package sportevent083.DANTsportevent083.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Forwards browser routes (up to three path segments, no file extension, not under /api)
 * to the React entry point, so new frontend pages work without editing this list.
 */
@Controller
public class SpaController {

    private static final String SEGMENT = "[^\\.]*";

    // CN: Trả index.html cho các đường dẫn của giao diện React (F5 không bị 404)
    @GetMapping({
            "/",
            "/{first:^(?!api$)" + SEGMENT + "}",
            "/{first:^(?!api$)" + SEGMENT + "}/{second:" + SEGMENT + "}",
            "/{first:^(?!api$)" + SEGMENT + "}/{second:" + SEGMENT + "}/{third:" + SEGMENT + "}"
    })
    public String forwardToApp() {
        return "forward:/index.html";
    }
}
