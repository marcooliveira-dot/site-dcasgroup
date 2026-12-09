package com.dcasgroup.quiosque;

import java.net.URI;
import java.util.Locale;

public final class NavigationPolicy {
    public static final String HOME = "https://novosite.dcasgroup.com.br/";
    private static final String[] ROOTS = {"dcasgroup.com.br", "dcasgroup.com", "dcasfacilities.com.br", "dcas.pythonanywhere.com", "zapsign.com.br", "audaxco.com"};
    public static boolean allowed(String address) {
        try {
            URI uri = new URI(address);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != 443)) return false;
            String host = uri.getHost().toLowerCase(Locale.ROOT);
            for (String root : ROOTS) if (host.equals(root) || host.endsWith("." + root)) return true;
        } catch (Exception ignored) {}
        return false;
    }
    public static boolean communication(String address) {
        try { String s = new URI(address).getScheme(); return "tel".equalsIgnoreCase(s) || "mailto".equalsIgnoreCase(s) || "https".equalsIgnoreCase(s); }
        catch (Exception ignored) { return false; }
    }
    private NavigationPolicy() {}
}
