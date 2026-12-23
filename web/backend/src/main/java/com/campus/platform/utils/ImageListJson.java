package com.campus.platform.utils;

import cn.hutool.core.util.StrUtil;
import cn.hutool.json.JSONUtil;

import com.campus.platform.common.BizException;
import com.campus.platform.common.ResultCode;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;

/** 数据库图片列表字段的 JSON 转换。 */
public final class ImageListJson {

    private ImageListJson() {
    }

    public static final int MAX_IMAGE_BYTES = 3 * 1024 * 1024;
    private static final int MAX_ENCODED_BYTES = 4 * (MAX_IMAGE_BYTES / 3);

    /** Validate publication input only. Historical data and response mapping remain readable. */
    public static String forPublication(List<String> images, int limit) {
        if (images == null || images.isEmpty()) return null;
        if (images.size() > limit) {
            throw new BizException(ResultCode.BAD_REQUEST, "最多可上传 " + limit + " 张图片");
        }
        for (String url : images) {
            if (url == null || url.isBlank()) throw new BizException(ResultCode.BAD_REQUEST, "请重新上传图片");
            if (url.startsWith("data:") && url.length() - url.indexOf(',') - 1 > MAX_ENCODED_BYTES) {
                throw new BizException(ResultCode.BAD_REQUEST, "单张图片不能超过 3 MB");
            }
        }
        String json = toJson(images);
        if (json.getBytes(StandardCharsets.UTF_8).length > (long) limit * (MAX_ENCODED_BYTES + 128)) {
            throw new BizException(ResultCode.BAD_REQUEST, "图片总量过大，请压缩后再提交");
        }
        return json;
    }

    public static String toJson(List<String> images) {
        return images == null || images.isEmpty() ? null : JSONUtil.toJsonStr(images);
    }

    public static List<String> parseJson(String json) {
        if (StrUtil.isBlank(json)) {
            return Collections.emptyList();
        }
        try {
            return JSONUtil.toList(json, String.class);
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    public static String firstImage(String json) {
        List<String> list = parseJson(json);
        return list.isEmpty() ? null : list.get(0);
    }
}
