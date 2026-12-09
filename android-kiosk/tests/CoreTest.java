import com.dcasgroup.quiosque.PinCodec;
import com.dcasgroup.quiosque.NavigationPolicy;
public final class CoreTest {
    private static void check(boolean value,String label){if(!value)throw new AssertionError(label);}
    public static void main(String[] args) throws Exception {
        String pin="78492361",hash=PinCodec.encode(pin);
        check(PinCodec.verify(pin,hash),"PIN correto");check(!PinCodec.verify("111111",hash),"PIN errado");check(!hash.equals(PinCodec.encode(pin)),"Salt único");
        check(!PinCodec.valid("1234"),"PIN curto");check(!PinCodec.valid("12345a"),"Somente números");check(!PinCodec.verify(pin,"quebrado"),"Hash inválido");check(!hash.contains(pin),"PIN não fica em texto puro");
        for(String url:new String[]{NavigationPolicy.HOME,"https://registro.dcasgroup.com.br/","https://ambtest.dcasfacilities.com.br/","https://dcas.pythonanywhere.com/estoque/","https://app.zapsign.com.br/","https://audaxco.com/portfolio/butterfly-desinfetante/"})check(NavigationPolicy.allowed(url),url);
        for(String url:new String[]{"http://novosite.dcasgroup.com.br/","https://dcasgroup.com.br.evil.example/","https://evil-dcasgroup.com.br/","https://evil.example@novosite.dcasgroup.com.br/","https://novosite.dcasgroup.com.br:8443/","file:///sdcard/private","javascript:alert(1)","intent://settings","https://example.org/"})check(!NavigationPolicy.allowed(url),url);
        check(NavigationPolicy.communication("tel:+551152001878"),"Contato via autorização");check(!NavigationPolicy.communication("intent://settings"),"Intent arbitrário bloqueado");
        System.out.println("PIN: hash, salt, validação e rejeição; navegação: HTTPS, domínios e bloqueio de desvios: OK.");
    }
}
