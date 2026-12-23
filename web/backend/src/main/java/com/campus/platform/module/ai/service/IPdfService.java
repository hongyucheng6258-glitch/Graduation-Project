package com.campus.platform.module.ai.service;

import com.campus.platform.module.ai.vo.PdfDocVO;
import org.springframework.web.multipart.MultipartFile;

public interface IPdfService {

    PdfDocVO upload(Long userId, MultipartFile file);

    PdfDocVO submit(Long userId, MultipartFile file);

    PdfDocVO retry(Long userId, Long docId);

    PdfDocVO getDoc(Long userId, Long docId);
}
