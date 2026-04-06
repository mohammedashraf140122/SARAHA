const crypto = require('crypto');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');

let keyPair = null;

function getDemoKeyPair() {
  if (!keyPair) {
    keyPair = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
  }
  return keyPair;
}

/** Demo: expose public key (Assignment 9 — asymmetric encryption illustration). */
exports.getPublicKey = (req, res) => {
  const { publicKey } = getDemoKeyPair();
  res.json({
    status: 'success',
    algorithm: 'RSA-OAEP',
    oaepHash: 'sha256',
    publicKey,
    note:
      'Demo keys are ephemeral (new pair on server restart). Encrypt with Node: crypto.publicEncrypt({ key, padding: RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(text)).',
  });
};

/** Demo: decrypt base64 ciphertext that was encrypted with our public key. */
exports.decryptDemo = catchAsync(async (req, res) => {
  const { ciphertextBase64 } = req.body;
  if (!ciphertextBase64 || typeof ciphertextBase64 !== 'string') {
    throw new AppError('ciphertextBase64 is required', 400);
  }
  let buf;
  try {
    buf = Buffer.from(ciphertextBase64, 'base64');
  } catch {
    throw new AppError('Invalid base64', 400);
  }
  const { privateKey } = getDemoKeyPair();
  try {
    const decrypted = crypto.privateDecrypt(
      {
        key: privateKey,
        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256',
      },
      buf
    );
    res.json({
      status: 'success',
      data: { plaintext: decrypted.toString('utf8') },
    });
  } catch {
    throw new AppError('Decryption failed (wrong key or corrupt ciphertext)', 400);
  }
});
