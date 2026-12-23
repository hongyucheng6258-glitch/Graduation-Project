package com.campus.platform.module.upload.controller;

import com.campus.platform.module.upload.service.PublicationImages;
import com.campus.platform.module.upload.service.IUploadService;
import com.campus.platform.module.upload.vo.UploadVO;

import com.campus.platform.common.Result;
import com.campus.platform.common.UserContext;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/upload")
@RequiredArgsConstructor
public class UploadController {
    private final IUploadService uploadService;
    private final PublicationImages pictures;

    @GetMapping("/picture/{id}")
    public Result<String> preview(@PathVariable long id) {
        return Result.ok(pictures.read(id, UserContext.getUid(), false));
    }

    @PostMapping("/image")
    public Result<UploadVO> uploadImage(@RequestParam("file") MultipartFile file,
                                        @RequestParam(defaultValue = "false") boolean reference) {
        UploadVO image = uploadService.uploadImage(UserContext.getUid(), file);
        if (reference) image.setUrl(PublicationImages.url(image.getResourceId()));
        return Result.ok(image);
    }

    @PostMapping("/file")
    public Result<UploadVO> uploadFile(@RequestParam("file") MultipartFile file) {
        return Result.ok(uploadService.uploadFile(UserContext.getUid(), file));
    }
}
