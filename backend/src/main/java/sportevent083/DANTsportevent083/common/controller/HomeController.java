package sportevent083.DANTsportevent083.common.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import sportevent083.DANTsportevent083.common.dto.ApiResponse;

@RestController
public class HomeController {

    @GetMapping("/")
    public ApiResponse<String> home() {
        return ApiResponse.success("DANT SportEvent API is running successfully!", "Welcome to Backend System");
    }
}