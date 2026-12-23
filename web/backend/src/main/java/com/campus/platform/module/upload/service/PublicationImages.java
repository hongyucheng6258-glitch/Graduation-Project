package com.campus.platform.module.upload.service;

import com.campus.platform.common.BizException;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.upload.mapper.UploadResourceMapper;
import com.campus.platform.utils.ImageListJson;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.function.IntSupplier;
import java.util.function.Supplier;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class PublicationImages {
    private static final Pattern REF = Pattern.compile("/api/media/picture/([1-9][0-9]{0,18})/0");
    private final UploadResourceMapper resources;

    public static String url(long id) {
        return "/api/media/picture/" + id + "/0";
    }

    public static List<String> references(List<Long> ids) {
        return ids == null ? List.of() : ids.stream().map(PublicationImages::url).toList();
    }

    public String resolvePublic(String value) {
        if (value == null || !value.startsWith("/api/media/picture/")) return value;
        return read(ids(List.of(value)).getFirst(), null, false);
    }

    static List<Long> ids(List<String> images) {
        if (images == null) return List.of();
        return images.stream().filter(s -> s.startsWith("/api/media/picture/")).map(s -> {
            var match = REF.matcher(s);
            if (!match.matches()) throw invalid();
            try {
                return Long.parseLong(match.group(1));
            } catch (NumberFormatException e) {
                throw invalid();
            }
        }).distinct().sorted().toList();
    }

    // Run the write and resource binding together, without extending the transaction to an AI call.
    @Transactional
    public void persist(long owner, String type, List<String> images, IntSupplier write, Supplier<Long> entityId) {
        var refs = ids(images);
        if (write.getAsInt() != 1) throw new BizException(ResultCode.BAD_REQUEST, "内容已变更，请刷新重试");
        if (refs.isEmpty()) return;
        long id = entityId.get();
        var eligible = resources.lockImages(owner, type, id, refs, ImageListJson.MAX_IMAGE_BYTES);
        if (!refs.equals(eligible)) throw invalid();
        resources.bindImages(owner, type, id, refs);
    }

    public String read(long id, Long owner, boolean admin) {
        String url = resources.publicationImage(id, owner, admin, url(id));
        if (url == null) throw new BizException(ResultCode.NOT_FOUND, "图片不存在");
        return url;
    }

    private static BizException invalid() {
        return new BizException(ResultCode.BAD_REQUEST, "图片不存在、不属于当前用户或已用于其他内容，请重新上传");
    }
}
