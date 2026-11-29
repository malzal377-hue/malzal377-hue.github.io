/* Sentinel encryption engine (Web Crypto API only — no third-party code, works fully offline).
 *
 * Passphrase mode : PBKDF2-HMAC-SHA-256 (600,000 iterations) -> AES-256-GCM
 * Public-key mode : ECDH P-384 (ephemeral-static) -> HKDF-SHA-256 -> AES-256-GCM
 *
 * Envelope (binary, all integers big-endian):
 *   "SNTL" | version=1 | type
 *   type 1 (passphrase): iterations u32 | salt[16] | iv[12] | ciphertext+tag
 *   type 2 (public key): recipientKeyId[8] | ephPubLen u16 | ephPub (raw, uncompressed) | salt[16] | iv[12] | ciphertext+tag
 * Everything before the ciphertext is authenticated as AES-GCM additional data, so any change to the
 * header or ciphertext makes decryption fail.
 * Plaintext payload: kind u8 (0 = text, 1 = file) | nameLen u16 | name (UTF-8) | data
 */
(function (global) {
  'use strict';
  var subtle = global.crypto && global.crypto.subtle;
  var MAGIC = [0x53, 0x4e, 0x54, 0x4c], VERSION = 1;
  var PBKDF2_ITERATIONS = 600000, MAX_ITERATIONS = 10000000;
  var CURVE = 'P-384';
  var enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });

  function available() { return !!(subtle && global.isSecureContext); }
  function rand(n) { var a = new Uint8Array(n); global.crypto.getRandomValues(a); return a; }
  function concat(parts) {
    var len = parts.reduce(function (s, p) { return s + p.length; }, 0), out = new Uint8Array(len), o = 0;
    parts.forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  }
  function u16(n) { return new Uint8Array([(n >>> 8) & 255, n & 255]); }
  function u32(n) { return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]); }
  function rd16(b, o) { return (b[o] << 8) | b[o + 1]; }
  function rd32(b, o) { return ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]; }
  function b64(bytes) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  function unb64(str) {
    var s = atob(str.replace(/[^A-Za-z0-9+/=]/g, '')), out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function fail(msg) { var e = new Error(msg); e.userFacing = true; throw e; }

  // ---- payload ----
  function packPayload(kind, name, data) {
    var n = enc.encode(name || '').slice(0, 1024);
    return concat([new Uint8Array([kind]), u16(n.length), n, data]);
  }
  function unpackPayload(p) {
    if (p.length < 3) fail('Decrypted data is malformed.');
    var nl = rd16(p, 1);
    return { kind: p[0] === 1 ? 'file' : 'text', name: dec.decode(p.subarray(3, 3 + nl)), data: p.subarray(3 + nl) };
  }

  // ---- passphrase mode ----
  function passKey(pass, salt, iterations) {
    return subtle.importKey('raw', enc.encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iterations }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function encryptWithPassphrase(payload, pass) {
    if (!pass) return Promise.reject(new Error('Enter a passphrase.'));
    var salt = rand(16), iv = rand(12);
    var header = concat([new Uint8Array(MAGIC), new Uint8Array([VERSION, 1]), u32(PBKDF2_ITERATIONS), salt, iv]);
    return passKey(pass, salt, PBKDF2_ITERATIONS).then(function (key) {
      return subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: header }, key, payload);
    }).then(function (ct) { return concat([header, new Uint8Array(ct)]); });
  }

  // ---- public-key mode ----
  function keyId(spki) { return subtle.digest('SHA-256', spki).then(function (h) { return new Uint8Array(h).slice(0, 8); }); }
  function fingerprint(spki) {
    return subtle.digest('SHA-256', spki).then(function (h) { return hex(h).slice(0, 40).toUpperCase().match(/.{4}/g).join(' '); });
  }
  function hkdfKey(sharedBits, salt, usage) {
    return subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']).then(function (k) {
      return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: salt, info: enc.encode('Sentinel v1 ECDH-P384 AES-256-GCM') }, k, { name: 'AES-GCM', length: 256 }, false, [usage]);
    });
  }
  function importPublic(spki) { return subtle.importKey('spki', spki, { name: 'ECDH', namedCurve: CURVE }, true, []); }
  function encryptToPublicKey(payload, recipientSpki) {
    var salt = rand(16), iv = rand(12), eph, recip, header;
    return Promise.all([importPublic(recipientSpki), keyId(recipientSpki), subtle.generateKey({ name: 'ECDH', namedCurve: CURVE }, true, ['deriveBits'])])
      .then(function (r) {
        recip = r[0]; eph = r[2];
        return subtle.exportKey('raw', eph.publicKey).then(function (raw) {
          raw = new Uint8Array(raw);
          header = concat([new Uint8Array(MAGIC), new Uint8Array([VERSION, 2]), r[1], u16(raw.length), raw, salt, iv]);
          return subtle.deriveBits({ name: 'ECDH', public: recip }, eph.privateKey, 384);
        });
      })
      .then(function (bits) { return hkdfKey(bits, salt, 'encrypt'); })
      .then(function (key) { return subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: header }, key, payload); })
      .then(function (ct) { return concat([header, new Uint8Array(ct)]); });
  }

  // ---- parse + decrypt ----
  function inspect(bytes) {
    if (bytes.length < 6 || MAGIC.some(function (m, i) { return bytes[i] !== m; })) fail('This is not Sentinel-encrypted data.');
    if (bytes[4] !== VERSION) fail('Unsupported Sentinel format version ' + bytes[4] + '.');
    var type = bytes[5];
    if (type === 1) {
      if (bytes.length < 6 + 4 + 16 + 12 + 16) fail('Encrypted data is truncated.');
      return { type: 'passphrase', iterations: rd32(bytes, 6), salt: bytes.slice(10, 26), iv: bytes.slice(26, 38), headerLen: 38 };
    }
    if (type === 2) {
      var l = rd16(bytes, 14), o = 16 + l;
      if (bytes.length < o + 28 + 16) fail('Encrypted data is truncated.');
      return { type: 'publickey', keyId: bytes.slice(6, 14), eph: bytes.slice(16, o), salt: bytes.slice(o, o + 16), iv: bytes.slice(o + 16, o + 28), headerLen: o + 28 };
    }
    fail('Unknown Sentinel envelope type.');
  }
  function decryptEnvelope(bytes, opts) {
    var info;
    try { info = inspect(bytes); } catch (e) { return Promise.reject(e); }
    var header = bytes.subarray(0, info.headerLen), ct = bytes.subarray(info.headerLen);
    var keyP;
    if (info.type === 'passphrase') {
      if (!opts.passphrase) return Promise.reject(new Error('Enter the passphrase used to encrypt this.'));
      if (info.iterations < 100000 || info.iterations > MAX_ITERATIONS) return Promise.reject(new Error('Rejected: unsafe key-derivation settings in header.'));
      keyP = passKey(opts.passphrase, info.salt, info.iterations);
    } else {
      if (!opts.privateKey) return Promise.reject(new Error('This message was encrypted to a public key. Unlock your key pair to decrypt it.'));
      if (opts.myKeyId && info.keyId.some(function (b, i) { return b !== opts.myKeyId[i]; })) return Promise.reject(new Error('This message was encrypted for a different key pair.'));
      keyP = subtle.importKey('raw', info.eph, { name: 'ECDH', namedCurve: CURVE }, false, [])
        .then(function (eph) { return subtle.deriveBits({ name: 'ECDH', public: eph }, opts.privateKey, 384); })
        .then(function (bits) { return hkdfKey(bits, info.salt, 'decrypt'); });
    }
    return keyP.then(function (key) {
      return subtle.decrypt({ name: 'AES-GCM', iv: info.iv, additionalData: header }, key, ct);
    }).then(function (pt) { return unpackPayload(new Uint8Array(pt)); }, function (e) {
      if (e && e.userFacing) throw e;
      fail(info.type === 'passphrase' ? 'Wrong passphrase, or the data was modified.' : 'Decryption failed: wrong key, or the data was modified.');
    });
  }

  // ---- key pairs ----
  // The private key is stored only as a passphrase-encrypted envelope (PKCS#8 inside).
  function generateKeyPair(name, passphrase) {
    var kp;
    return subtle.generateKey({ name: 'ECDH', namedCurve: CURVE }, true, ['deriveBits']).then(function (k) {
      kp = k;
      return Promise.all([subtle.exportKey('spki', k.publicKey), subtle.exportKey('pkcs8', k.privateKey)]);
    }).then(function (r) {
      var spki = new Uint8Array(r[0]), pk = new Uint8Array(r[1]);
      return encryptWithPassphrase(packPayload(2, 'private-key', pk), passphrase).then(function (wrapped) {
        pk.fill(0);
        return Promise.all([fingerprint(spki), keyId(spki)]).then(function (f) {
          return { name: name, created: Date.now(), spki: b64(spki), priv: b64(wrapped), fingerprint: f[0], id: b64(f[1]) };
        });
      });
    });
  }
  function unlockPrivateKey(me, passphrase) {
    return decryptEnvelope(unb64(me.priv), { passphrase: passphrase }).catch(function () { fail('Wrong passphrase for your key pair.'); })
      .then(function (p) { return subtle.importKey('pkcs8', p.data, { name: 'ECDH', namedCurve: CURVE }, false, ['deriveBits']); });
  }
  var CARD_HEAD = '-----BEGIN SENTINEL PUBLIC KEY-----', CARD_TAIL = '-----END SENTINEL PUBLIC KEY-----';
  function publicCard(me) {
    return CARD_HEAD + '\nName: ' + me.name.replace(/[\r\n]/g, ' ') + '\n\n' + me.spki.match(/.{1,64}/g).join('\n') + '\n' + CARD_TAIL;
  }
  function parseCard(text) {
    var m = text.match(/-----BEGIN SENTINEL PUBLIC KEY-----([\s\S]*?)-----END SENTINEL PUBLIC KEY-----/);
    if (!m) fail('Paste a complete Sentinel public key block.');
    var body = m[1], nm = body.match(/Name:\s*(.*)/), name = nm ? nm[1].trim() : '';
    var spki = unb64(body.replace(/Name:.*/, ''));
    return importPublic(spki).catch(function () { fail('That public key is invalid or not a P-384 key.'); }).then(function () {
      return Promise.all([fingerprint(spki), keyId(spki)]).then(function (f) { return { name: name, spki: b64(spki), fingerprint: f[0], id: b64(f[1]), added: Date.now() }; });
    });
  }

  // ---- armor for text ----
  var MSG_HEAD = '-----BEGIN SENTINEL MESSAGE-----', MSG_TAIL = '-----END SENTINEL MESSAGE-----';
  function armor(bytes) { return MSG_HEAD + '\n' + b64(bytes).match(/.{1,64}/g).join('\n') + '\n' + MSG_TAIL; }
  function dearmor(text) {
    var m = text.match(/-----BEGIN SENTINEL MESSAGE-----([\s\S]*?)-----END SENTINEL MESSAGE-----/);
    try { return unb64(m ? m[1] : text); } catch (e) { fail('This is not a Sentinel message block.'); }
  }

  global.SentinelCrypto = {
    available: available,
    encryptText: function (text, opts) {
      var p = packPayload(0, '', enc.encode(text));
      return (opts.recipientSpki ? encryptToPublicKey(p, unb64(opts.recipientSpki)) : encryptWithPassphrase(p, opts.passphrase)).then(armor);
    },
    encryptFile: function (name, bytes, opts) {
      var p = packPayload(1, name, bytes);
      return opts.recipientSpki ? encryptToPublicKey(p, unb64(opts.recipientSpki)) : encryptWithPassphrase(p, opts.passphrase);
    },
    decryptText: function (text, opts) {
      return Promise.resolve().then(function () { return decryptEnvelope(dearmor(text), opts); }).then(function (r) {
        if (r.kind === 'file') return { kind: 'file', name: r.name, data: r.data };
        return { kind: 'text', text: dec.decode(r.data) };
      });
    },
    decryptBytes: function (bytes, opts) { return decryptEnvelope(bytes, opts); },
    inspect: function (bytesOrText) {
      var b = typeof bytesOrText === 'string' ? dearmor(bytesOrText) : bytesOrText;
      var i = inspect(b);
      return { type: i.type, keyId: i.keyId ? b64(i.keyId) : null };
    },
    generateKeyPair: generateKeyPair, unlockPrivateKey: unlockPrivateKey,
    publicCard: publicCard, parseCard: parseCard, b64: b64, unb64: unb64,
    PBKDF2_ITERATIONS: PBKDF2_ITERATIONS, CURVE: CURVE
  };
})(window);
