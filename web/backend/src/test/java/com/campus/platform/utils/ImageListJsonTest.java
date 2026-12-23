package com.campus.platform.utils;

import com.campus.platform.common.BizException;
import org.junit.jupiter.api.Test;

import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ImageListJsonTest {
    @Test
    void publicationChecksBase64SizeBeforeSerializing() {
        String image = "data:image/jpeg;base64," + "AAAA".repeat(1024 * 1024);
        assertDoesNotThrow(() -> ImageListJson.forPublication(List.of(image), 1));
        assertThrows(BizException.class, () -> ImageListJson.forPublication(List.of(image + "AA=="), 9));
    }

    @Test
    void countIsEnforcedOnlyForNewPublications() {
        var urls = Collections.nCopies(9, "/api/media/idle/1/0");
        String json = ImageListJson.forPublication(urls, 9);
        assertThrows(BizException.class, () -> ImageListJson.forPublication(urls, 6));
        assertEquals(urls, ImageListJson.parseJson(json));
        assertNull(ImageListJson.forPublication(List.of(), 3));
    }
}
