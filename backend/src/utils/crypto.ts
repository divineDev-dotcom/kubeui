import crypto from 'node:crypto';
import dotenv from 'dotenv';
dotenv.config();

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const MASTER_KEY = process.env.MASTER_ENCRYPTION_KEY || '';

/**
 * Production-grade Authenticated Encryption (AES-256-GCM) Utility for Phase 8.
 */
export class Crypto {
    /**
     * Encrypts a string using the master key.
     * Returns a formatted bundle: iv:authTag:encrypted
     */
    public static encrypt(text: string): string {
        if (!MASTER_KEY || MASTER_KEY.length < 32) {
            throw new Error('MASTER_ENCRYPTION_KEY must be at least 32 characters');
        }

        const iv = crypto.randomBytes(IV_LENGTH);
        const key = crypto.createHash('sha256').update(MASTER_KEY).digest();
        const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
        
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        const authTag = cipher.getAuthTag().toString('hex');
        
        return `${iv.toString('hex')}:${authTag}:${encrypted}`;
    }

    /**
     * Decrypts a bundle using the master key.
     */
    public static decrypt(bundle: string): string {
        if (!MASTER_KEY || MASTER_KEY.length < 32) {
            throw new Error('MASTER_ENCRYPTION_KEY must be at least 32 characters');
        }

        const [ivHex, authTagHex, encryptedText] = bundle.split(':');
        if (!ivHex || !authTagHex || !encryptedText) {
            throw new Error('Invalid encrypted data format');
        }

        const iv = Buffer.from(ivHex, 'hex');
        const authTag = Buffer.from(authTagHex, 'hex');
        const key = crypto.createHash('sha256').update(MASTER_KEY).digest();
        const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
        
        decipher.setAuthTag(authTag);
        
        let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        
        return decrypted;
    }
}

// Named exports for convenience
export const encrypt = Crypto.encrypt.bind(Crypto);
export const decrypt = Crypto.decrypt.bind(Crypto);
