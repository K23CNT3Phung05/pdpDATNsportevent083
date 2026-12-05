package sportevent083.DANTsportevent083;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class DANTsportevent083Application {

    public static void main(String[] args) {
        SpringApplication.run(DANTsportevent083Application.class, args);
    }

}
