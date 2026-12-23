package com.campus.platform.module.ai.mapper;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campus.platform.module.ai.entity.WrongQuestion;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Param;
import java.time.LocalDateTime;
import com.campus.platform.module.ai.vo.WrongQuestionStatsVO;

/**
 * WrongQuestion Mapper（MyBatis-Plus BaseMapper，CRUD 零 XML）。
 */
@Mapper
public interface WrongQuestionMapper extends BaseMapper<WrongQuestion> {
    @Select("""
            SELECT COUNT(*) AS total, COUNT(CASE WHEN status=0 THEN 1 END) AS pending,
                   COUNT(CASE WHEN status=1 THEN 1 END) AS reviewing,
                   COUNT(CASE WHEN status=2 THEN 1 END) AS basic,
                   COUNT(CASE WHEN status=3 THEN 1 END) AS mastered,
                   COUNT(CASE WHEN status=0 OR next_review_time<=#{now} THEN 1 END) AS todayPending
            FROM wrong_question WHERE user_id=#{userId}
            """)
    WrongQuestionStatsVO statistics(@Param("userId") Long userId, @Param("now") LocalDateTime now);

    default void applyReviewSort(LambdaQueryWrapper<WrongQuestion> wrapper, String sort) {
        if ("last_review_asc".equals(sort)) {
            // 从未复习（null）最优先
            wrapper.last("ORDER BY last_review_time IS NULL DESC, last_review_time ASC, id DESC");
        } else if ("wrong_desc".equals(sort)) {
            wrapper.orderByDesc(WrongQuestion::getWrongCount).orderByDesc(WrongQuestion::getId);
        } else if ("difficulty_desc".equals(sort)) {
            wrapper.last("ORDER BY FIELD(difficulty, '难', '中', '易') DESC, id DESC");
        } else {
            wrapper.orderByDesc(WrongQuestion::getId);
        }
    }

}
