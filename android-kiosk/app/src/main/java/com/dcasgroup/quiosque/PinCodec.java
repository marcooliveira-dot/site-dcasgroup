package com.dcasgroup.quiosque;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

public final class PinCodec {
    private static final int ITERATIONS = 150000;
    public static boolean valid(String pin) { return pin != null && pin.matches("[0-9]{6,12}"); }
    public static String encode(String pin) throws Exception {
        if (!valid(pin)) throw new IllegalArgumentException("Use de 6 a 12 números.");
        byte[] salt = new byte[16]; new SecureRandom().nextBytes(salt);
        return ITERATIONS + ":" + Base64.getEncoder().encodeToString(salt) + ":" + Base64.getEncoder().encodeToString(derive(pin, salt, ITERATIONS));
    }
    public static boolean verify(String pin, String encoded) {
        if (!valid(pin) || encoded == null) return false;
        try {
            String[] parts = encoded.split(":");
            if (parts.length != 3) return false;
            int rounds = Integer.parseInt(parts[0]);
            if (rounds < 100000 || rounds > 500000) return false;
            byte[] salt = Base64.getDecoder().decode(parts[1]), hash = Base64.getDecoder().decode(parts[2]);
            if (salt.length != 16 || hash.length != 32) return false;
            return MessageDigest.isEqual(hash, derive(pin, salt, rounds));
        } catch (Exception ignored) { return false; }
    }
    private static byte[] derive(String pin, byte[] salt, int rounds) throws Exception {
        PBEKeySpec spec = new PBEKeySpec(pin.toCharArray(), salt, rounds, 256);
        try { return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(); }
        finally { spec.clearPassword(); }
    }
    private PinCodec() {}
}
