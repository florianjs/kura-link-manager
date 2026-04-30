/**
 * Zero-Knowledge Encryption Service
 *
 * This service provides encryption/decryption using:
 * - PBKDF2 for key derivation from password
 * - AES-GCM for symmetric encryption
 *
 * IMPORTANT: The password is NEVER stored. Only the salt and encrypted data are stored.
 * If the user loses their password, they lose access to their encrypted data.
 */

const PBKDF2_ITERATIONS = 100000;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const VERIFICATION_TEXT = 'KURA_VERIFICATION_TOKEN';

/**
 * Generate a random salt for key derivation
 */
export function generateSalt(): string {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  return arrayBufferToBase64(salt);
}

/**
 * Derive an AES-GCM key from a password using PBKDF2
 */
export async function deriveKey(
  password: string,
  salt: string
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passwordBuffer = encoder.encode(password);
  const saltBuffer = base64ToArrayBuffer(salt);

  // Import password as key material
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    'PBKDF2',
    false,
    ['deriveKey']
  );

  // Derive AES-GCM key
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  return key;
}

/**
 * Create a verification token that can be used to verify the password is correct
 * This is a known text encrypted with the derived key
 */
export async function createVerificationToken(key: CryptoKey): Promise<string> {
  return encrypt(VERIFICATION_TEXT, key);
}

/**
 * Verify if a password is correct by trying to decrypt the verification token
 */
export async function verifyPassword(
  password: string,
  salt: string,
  verificationToken: string
): Promise<{ valid: boolean; key?: CryptoKey }> {
  try {
    const key = await deriveKey(password, salt);
    const decrypted = await decrypt(verificationToken, key);

    if (decrypted === VERIFICATION_TEXT) {
      return { valid: true, key };
    }
    return { valid: false };
  } catch {
    // Decryption failed - wrong password
    return { valid: false };
  }
}

/**
 * Encrypt data using AES-GCM
 * Returns base64 encoded string containing: IV + ciphertext + auth tag
 */
export async function encrypt(data: string, key: CryptoKey): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);

  // Generate random IV
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));

  // Encrypt
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    dataBuffer
  );

  // Combine IV + ciphertext
  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(ciphertext), iv.length);

  return arrayBufferToBase64(combined);
}

/**
 * Decrypt data using AES-GCM
 */
export async function decrypt(
  encryptedData: string,
  key: CryptoKey
): Promise<string> {
  const combined = base64ToArrayBuffer(encryptedData);

  // Extract IV and ciphertext
  const iv = combined.slice(0, IV_LENGTH);
  const ciphertext = combined.slice(IV_LENGTH);

  // Decrypt
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ciphertext
  );

  const decoder = new TextDecoder();
  return decoder.decode(decrypted);
}

/**
 * Encrypt folder children (LinkItem array) to a JSON string
 */
export async function encryptFolderContent(
  children: import('../types/index.ts').LinkItem[],
  key: CryptoKey
): Promise<string> {
  const json = JSON.stringify(children);
  return encrypt(json, key);
}

/**
 * Decrypt folder children from encrypted string
 */
export async function decryptFolderContent(
  encryptedContent: string,
  key: CryptoKey
): Promise<import('../types/index.ts').LinkItem[]> {
  const json = await decrypt(encryptedContent, key);
  return JSON.parse(json);
}

// Helper functions for base64 encoding/decoding

function arrayBufferToBase64(buffer: Uint8Array | ArrayBuffer): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
