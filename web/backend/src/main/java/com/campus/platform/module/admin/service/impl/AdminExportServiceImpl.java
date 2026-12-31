package com.campus.platform.module.admin.service.impl;

import cn.idev.excel.FastExcel;
import cn.idev.excel.annotation.ExcelProperty;
import cn.idev.excel.annotation.write.style.ColumnWidth;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campus.platform.common.BizException;
import com.campus.platform.common.Constants;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.activity.entity.Activity;
import com.campus.platform.module.activity.entity.ActivityMember;
import com.campus.platform.module.activity.entity.ActivitySignin;
import com.campus.platform.module.activity.mapper.ActivityMapper;
import com.campus.platform.module.activity.mapper.ActivityMemberMapper;
import com.campus.platform.module.activity.mapper.ActivitySigninMapper;
import com.campus.platform.module.admin.service.IAdminExportService;
import com.campus.platform.module.user.entity.User;
import com.campus.platform.module.user.mapper.UserMapper;
import jakarta.annotation.Resource;
import jakarta.servlet.http.HttpServletResponse;
import lombok.Data;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 管理端导出：活动报名名单 / 签到名单（xlsx，由 FastExcel 生成）。
 *
 * <p>相比手写 CSV：学号等长数字串按文本单元格写入，Excel 打开不会被转成科学计数法；
 * 逗号、引号、换行等特殊字符由组件负责转义。
 */
@Service
public class AdminExportServiceImpl implements IAdminExportService {

    private static final String XLSX_CONTENT_TYPE =
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    @Resource
    private ActivityMapper activityMapper;
    @Resource
    private ActivityMemberMapper activityMemberMapper;
    @Resource
    private ActivitySigninMapper activitySigninMapper;
    @Resource
    private UserMapper userMapper;

    /** 导出报名名单 */
    @Override
    public void exportMembers(Long activityId, HttpServletResponse response) throws IOException {
        requireActivity(activityId);
        List<ActivityMember> members = activityMemberMapper.selectList(
                new LambdaQueryWrapper<ActivityMember>()
                        .eq(ActivityMember::getActivityId, activityId)
                        .orderByAsc(ActivityMember::getId));
        Map<Long, User> users = loadUsers(members.stream().map(ActivityMember::getUserId).toList());

        List<MemberRow> rows = new ArrayList<>(members.size());
        int i = 1;
        for (ActivityMember m : members) {
            User u = users.get(m.getUserId());
            MemberRow row = new MemberRow();
            row.setSeq(i++);
            row.setNickname(text(u == null ? null : u.getNickname()));
            row.setStudentNo(text(u == null ? null : u.getStudentNo()));
            row.setPhone(text(u == null ? null : u.getPhone()));
            row.setRemark(text(m.getRemark()));
            row.setStatus(memberStatusText(m.getStatus()));
            row.setCreateTime(formatTime(m.getCreateTime()));
            rows.add(row);
        }
        writeXlsx(response, "activity_" + activityId + "_报名名单.xlsx", "报名名单", MemberRow.class, rows);
    }

    /** 导出签到名单 */
    @Override
    public void exportSignins(Long activityId, HttpServletResponse response) throws IOException {
        requireActivity(activityId);
        List<ActivitySignin> signins = activitySigninMapper.selectList(
                new LambdaQueryWrapper<ActivitySignin>()
                        .eq(ActivitySignin::getActivityId, activityId)
                        .orderByAsc(ActivitySignin::getId));
        Map<Long, User> users = loadUsers(signins.stream().map(ActivitySignin::getUserId).toList());

        List<SigninRow> rows = new ArrayList<>(signins.size());
        int i = 1;
        for (ActivitySignin s : signins) {
            User u = users.get(s.getUserId());
            SigninRow row = new SigninRow();
            row.setSeq(i++);
            row.setNickname(text(u == null ? null : u.getNickname()));
            row.setStudentNo(text(u == null ? null : u.getStudentNo()));
            row.setSignTime(formatTime(s.getSignTime()));
            rows.add(row);
        }
        writeXlsx(response, "activity_" + activityId + "_签到名单.xlsx", "签到名单", SigninRow.class, rows);
    }

    private Activity requireActivity(Long activityId) {
        Activity activity = activityMapper.selectById(activityId);
        if (activity == null) {
            throw new BizException(ResultCode.NOT_FOUND, "活动不存在");
        }
        return activity;
    }

    private Map<Long, User> loadUsers(List<Long> userIds) {
        Map<Long, User> map = new HashMap<>();
        if (userIds == null || userIds.isEmpty()) {
            return map;
        }
        for (User u : userMapper.selectBatchIds(userIds)) {
            map.put(u.getId(), u);
        }
        return map;
    }

    private String memberStatusText(Integer status) {
        if (status == null) {
            return "";
        }
        return switch (status) {
            case Constants.MEMBER_PENDING -> "待审批";
            case Constants.MEMBER_APPROVED -> "已通过";
            case Constants.MEMBER_REJECTED -> "已拒绝";
            default -> String.valueOf(status);
        };
    }

    private static String text(String value) {
        return value == null ? "" : value;
    }

    private static String formatTime(LocalDateTime time) {
        return time == null ? "" : TIME_FORMAT.format(time);
    }

    private void writeXlsx(HttpServletResponse response, String filename, String sheetName,
                           Class<?> rowClass, List<?> rows) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        FastExcel.write(buffer, rowClass).sheet(sheetName).doWrite(rows);
        byte[] body = buffer.toByteArray();

        response.setContentType(XLSX_CONTENT_TYPE);
        // RFC 5987：ASCII 文件名 + UTF-8 编码文件名（中文名经 filename* 传递，避免容器丢弃非 ASCII 头）
        String asciiName = filename.replaceAll("[^\\p{ASCII}]", "_");
        response.setHeader("Content-Disposition",
                "attachment; filename=\"" + encodeFilename(asciiName) + "\"; filename*=UTF-8''"
                        + URLEncoder.encode(filename, StandardCharsets.UTF_8).replace("+", "%20"));
        response.setContentLength(body.length);
        try (OutputStream os = response.getOutputStream()) {
            os.write(body);
            os.flush();
        }
    }

    /** 文件名转义（去除逗号/引号，避免响应头注入） */
    private String encodeFilename(String name) {
        return name.replace("\"", "").replace(",", "").replace(";", "");
    }

    @Data
    public static class MemberRow {
        @ColumnWidth(9)
        @ExcelProperty("序号")
        private Integer seq;
        @ColumnWidth(18)
        @ExcelProperty("姓名")
        private String nickname;
        @ColumnWidth(22)
        @ExcelProperty("学号")
        private String studentNo;
        @ColumnWidth(18)
        @ExcelProperty("手机号")
        private String phone;
        @ColumnWidth(48)
        @ExcelProperty("报名说明")
        private String remark;
        @ColumnWidth(14)
        @ExcelProperty("状态")
        private String status;
        @ColumnWidth(24)
        @ExcelProperty("报名时间")
        private String createTime;
    }

    @Data
    public static class SigninRow {
        @ColumnWidth(9)
        @ExcelProperty("序号")
        private Integer seq;
        @ColumnWidth(18)
        @ExcelProperty("姓名")
        private String nickname;
        @ColumnWidth(22)
        @ExcelProperty("学号")
        private String studentNo;
        @ColumnWidth(24)
        @ExcelProperty("签到时间")
        private String signTime;
    }
}
