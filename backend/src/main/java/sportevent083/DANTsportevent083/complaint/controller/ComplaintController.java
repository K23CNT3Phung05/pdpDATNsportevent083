package sportevent083.DANTsportevent083.complaint.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import sportevent083.DANTsportevent083.complaint.service.ComplaintService;
import sportevent083.DANTsportevent083.complaint.service.ComplaintService.ComplaintDecision;
import sportevent083.DANTsportevent083.complaint.service.ComplaintService.ComplaintRequest;
import sportevent083.DANTsportevent083.complaint.service.ComplaintService.ComplaintView;

import java.util.List;

@RestController
public class ComplaintController {
    private final ComplaintService service;

    public ComplaintController(ComplaintService service) {
        this.service = service;
    }

    @PostMapping("/api/complaints")
    public ComplaintView file(Authentication auth, @RequestBody ComplaintRequest request) {
        return service.file(auth.getName(), request);
    }

    @GetMapping("/api/complaints/mine")
    public List<ComplaintView> mine(Authentication auth) {
        return service.mine(auth.getName());
    }

    /** Owners and organizers: complaints about their own courts or tournaments. */
    @GetMapping("/api/complaints/about-me")
    public List<ComplaintView> aboutMe(Authentication auth) {
        return service.aboutMe(auth.getName());
    }

    /** The case conversation, for the reporter, the partner responsible or an admin. */
    @GetMapping("/api/complaints/{id}/messages")
    public List<ComplaintService.MessageView> messages(Authentication auth, @PathVariable Long id) {
        return service.messages(auth.getName(), id);
    }

    /** Body: {"content": "..."}. */
    @PostMapping("/api/complaints/{id}/messages")
    public List<ComplaintService.MessageView> post(Authentication auth, @PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
        return service.post(auth.getName(), id, body == null ? null : body.get("content"));
    }

    @GetMapping("/api/admin/complaints")
    public List<ComplaintView> all() {
        return service.all();
    }

    @PutMapping("/api/admin/complaints/{id}")
    public ComplaintView decide(Authentication auth, @PathVariable Long id, @RequestBody ComplaintDecision decision) {
        return service.decide(auth.getName(), id, decision);
    }
}
