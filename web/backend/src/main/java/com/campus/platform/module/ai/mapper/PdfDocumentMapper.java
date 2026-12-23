package com.campus.platform.module.ai.mapper;

import com.campus.platform.module.ai.entity.PdfDocument;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Param;

/**
 * PdfDocument Mapper（MyBatis-Plus BaseMapper，CRUD 零 XML）。
 */
@Mapper
public interface PdfDocumentMapper extends BaseMapper<PdfDocument> {
    @Select("SELECT id,user_id,file_name,page_count,status FROM pdf_document WHERE id=#{id}")
    PdfDocument findMetadata(@Param("id") Long id);

    @Select("SELECT id,user_id,LEFT(text_content,8000) AS text_content FROM pdf_document WHERE id=#{id}")
    PdfDocument findPromptText(@Param("id") Long id);

    @Select("SELECT id,user_id,file_name,file_url FROM pdf_document WHERE id=#{id}")
    PdfDocument findFile(@Param("id") Long id);
}
