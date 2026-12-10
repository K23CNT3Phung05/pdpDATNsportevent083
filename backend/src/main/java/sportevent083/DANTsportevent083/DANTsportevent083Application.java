package sportevent083.DANTsportevent083;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@EnableScheduling
public class DANTsportevent083Application {

    public static void main(String[] args) {
        SpringApplication.run(DANTsportevent083Application.class, args);
    }

}
