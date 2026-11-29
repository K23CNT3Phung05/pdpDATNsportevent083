package sportevent083.DANTsportevent083.admin.service;

import org.springframework.stereotype.Service;
import sportevent083.DANTsportevent083.admin.repository.AdminRepository;
import sportevent083.DANTsportevent083.user.entity.User;

import java.util.List;

@Service
public class AdminUserService {

    private final AdminRepository adminRepository;

    public AdminUserService(AdminRepository adminRepository) {
        this.adminRepository = adminRepository;
    }

    public List<User> getAllUsers() {
        return adminRepository.findAll();
    }

    public void toggleUserStatus(Long userId) {
        User user = adminRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy người dùng với ID: " + userId));

        // TODO: Cập nhật trạng thái active/locked thực tế của user tại đây

        adminRepository.save(user);
    }
}