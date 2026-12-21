package sportevent083.DANTsportevent083.admin.controller;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import sportevent083.DANTsportevent083.admin.service.AdminOwnerReportService;

import java.time.LocalDate;

// CN: API báo cáo doanh thu từng chủ sân cho admin
@RestController
@RequestMapping("/api/admin/owners")
public class AdminOwnerReportController {

    private final AdminOwnerReportService service;

    public AdminOwnerReportController(AdminOwnerReportService service) {
        this.service = service;
    }

    /** Owners, their venues, operations and revenue over [from, to] (default: this month), plus system totals. */
    // CN: Admin - chu san & doanh thu toan he thong
    @GetMapping("/report")
    public ResponseEntity<AdminOwnerReportService.Report> report(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(service.report(from, to));
    }
}
