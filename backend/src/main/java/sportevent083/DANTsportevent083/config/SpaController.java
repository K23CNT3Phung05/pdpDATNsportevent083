package sportevent083.DANTsportevent083.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** Forwards browser routes to the React entry point in the packaged demo. */
@Controller
public class SpaController {

    @GetMapping({
            "/", "/login", "/register", "/profile", "/my-bookings",
            "/venues", "/venues/{id}",
            "/tournaments", "/tournaments/{id}",
            "/shop", "/news",
            "/owner/dashboard", "/organizer/dashboard",
            "/admin", "/admin/{section}"
    })
    public String forwardToApp() {
        return "forward:/index.html";
    }
}
