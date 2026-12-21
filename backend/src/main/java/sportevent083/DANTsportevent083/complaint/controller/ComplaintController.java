package sportevent083.DANTsportevent083.complaint.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.complaint.service.ComplaintService;
import sportevent083.DANTsportevent083.complaint.service.ComplaintService.ComplaintDecision;
import sportevent083.DANTsportevent083.complaint.service.ComplaintService.ComplaintRequest;
import sportevent083.DANTsportevent083.complaint.service.ComplaintService.ComplaintView;

import java.util.List;

// CN: API khiếu nại: khách gửi, chủ sân/ban tổ chức trả lời, admin giải quyết
@RestController
public class ComplaintController {
    private final ComplaintService service;

    public ComplaintController(ComplaintService service) {
        this.service = service;
    }

    // CN: Khieu nai - gui khieu nai
    @PostMapping("/api/complaints")
    public ComplaintView file(Authentication auth, @RequestBody ComplaintRequest request) {
        return service.file(auth.getName(), request);
    }

    // CN: Khieu nai - danh sach khieu nai cua toi
    @GetMapping("/api/complaints/mine")
    public List<ComplaintView> mine(Authentication auth) {
        return service.mine(auth.getName());
    }

    /** Owners and organizers: complaints about their own courts or tournaments. */
    // CN: Khieu nai - khieu nai lien quan toi chu san
    @GetMapping("/api/complaints/about-me")
    public List<ComplaintView> aboutMe(Authentication auth) {
        return service.aboutMe(auth.getName());
    }

    /** The case conversation, for the reporter, the partner responsible or an admin. */
    // CN: Khieu nai - xem tin nhan trao doi
    @GetMapping("/api/complaints/{id}/messages")
    public List<ComplaintService.MessageView> messages(Authentication auth, @PathVariable Long id) {
        return service.messages(auth.getName(), id);
    }

    /** Body: {"content": "..."}. */
    // CN: Khieu nai - gui tin nhan trao doi
    @PostMapping("/api/complaints/{id}/messages")
    public List<ComplaintService.MessageView> post(Authentication auth, @PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
        return service.post(auth.getName(), id, body == null ? null : body.get("content"));
    }

    // CN: Admin - danh sach khieu nai
    @GetMapping("/api/admin/complaints")
    public List<ComplaintView> all() {
        return service.all();
    }

    // CN: Admin - xu ly/tra loi khieu nai
    @PutMapping("/api/admin/complaints/{id}")
    public ComplaintView decide(Authentication auth, @PathVariable Long id, @RequestBody ComplaintDecision decision) {
        return service.decide(auth.getName(), id, decision);
    }
}
