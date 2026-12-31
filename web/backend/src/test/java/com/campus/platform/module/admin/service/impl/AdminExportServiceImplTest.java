package com.campus.platform.module.admin.service.impl;

import com.campus.platform.common.BizException;
import com.campus.platform.common.Constants;
import com.campus.platform.module.activity.entity.Activity;
import com.campus.platform.module.activity.entity.ActivityMember;
import com.campus.platform.module.activity.entity.ActivitySignin;
import com.campus.platform.module.activity.mapper.ActivityMapper;
import com.campus.platform.module.activity.mapper.ActivityMemberMapper;
import com.campus.platform.module.activity.mapper.ActivitySigninMapper;
import com.campus.platform.module.user.entity.User;
import com.campus.platform.module.user.mapper.UserMapper;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletResponse;

import java.io.ByteArrayInputStream;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@DisplayName("管理端导出：使用 FastExcel 生成 xlsx（等价替换原手写 CSV）")
class AdminExportServiceImplTest {

    @Mock
    private ActivityMapper activityMapper;
    @Mock
    private ActivityMemberMapper activityMemberMapper;
    @Mock
    private ActivitySigninMapper activitySigninMapper;
    @Mock
    private UserMapper userMapper;
    @InjectMocks
    private AdminExportServiceImpl service;

    private static User user(long id, String nickname, String studentNo) {
        User u = new User();
        u.setId(id);
        u.setNickname(nickname);
        u.setStudentNo(studentNo);
        u.setPhone("13800000000");
        return u;
    }

    private static Activity activity(long id) {
        Activity a = new Activity();
        a.setId(id);
        return a;
    }

    @Test
    @DisplayName("报名名单：表头、文本学号、特殊字符与状态文案正确写入 xlsx")
    void exportMembersWritesXlsx() throws Exception {
        when(activityMapper.selectById(5L)).thenReturn(activity(5L));
        ActivityMember m = new ActivityMember();
        m.setActivityId(5L);
        m.setUserId(9L);
        m.setRemark("带,逗号 和\"引号\"");
        m.setStatus(Constants.MEMBER_APPROVED);
        m.setCreateTime(LocalDateTime.of(2026, 12, 20, 10, 0, 0));
        when(activityMemberMapper.selectList(any())).thenReturn(List.of(m));
        when(userMapper.selectBatchIds(any())).thenReturn(List.of(user(9L, "小明", "20210001001")));

        MockHttpServletResponse response = new MockHttpServletResponse();
        service.exportMembers(5L, response);

        assertThat(response.getContentType())
                .isEqualTo("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        assertThat(response.getHeader("Content-Disposition"))
                .contains("attachment;")
                .contains(".xlsx")
                .contains("filename*=UTF-8''");
        try (XSSFWorkbook workbook = new XSSFWorkbook(new ByteArrayInputStream(response.getContentAsByteArray()))) {
            Sheet sheet = workbook.getSheet("报名名单");
            assertThat(sheet.getColumnWidth(2)).isGreaterThanOrEqualTo(18 * 256);
            assertThat(sheet.getColumnWidth(4)).isGreaterThanOrEqualTo(32 * 256);
            assertThat(sheet.getColumnWidth(6)).isGreaterThanOrEqualTo(21 * 256);
            assertThat(sheet).isNotNull();
            Row header = sheet.getRow(0);
            assertThat(header.getCell(0).getStringCellValue()).isEqualTo("序号");
            assertThat(header.getCell(1).getStringCellValue()).isEqualTo("姓名");
            assertThat(header.getCell(2).getStringCellValue()).isEqualTo("学号");
            assertThat(header.getCell(3).getStringCellValue()).isEqualTo("手机号");
            assertThat(header.getCell(4).getStringCellValue()).isEqualTo("报名说明");
            assertThat(header.getCell(5).getStringCellValue()).isEqualTo("状态");
            assertThat(header.getCell(6).getStringCellValue()).isEqualTo("报名时间");

            Row row = sheet.getRow(1);
            assertThat(row.getCell(0).getNumericCellValue()).isEqualTo(1d);
            assertThat(row.getCell(1).getStringCellValue()).isEqualTo("小明");
            // 学号保持文本单元格，Excel 不会转科学计数法
            assertThat(row.getCell(2).getCellType()).isEqualTo(CellType.STRING);
            assertThat(row.getCell(2).getStringCellValue()).isEqualTo("20210001001");
            assertThat(row.getCell(3).getStringCellValue()).isEqualTo("13800000000");
            assertThat(row.getCell(4).getStringCellValue()).isEqualTo("带,逗号 和\"引号\"");
            assertThat(row.getCell(5).getStringCellValue()).isEqualTo("已通过");
            assertThat(row.getCell(6).getStringCellValue()).isEqualTo("2026-12-20 10:00:00");
        }
    }

    @Test
    @DisplayName("签到名单：表头与签到时间格式正确")
    void exportSigninsWritesXlsx() throws Exception {
        when(activityMapper.selectById(7L)).thenReturn(activity(7L));
        ActivitySignin s = new ActivitySignin();
        s.setActivityId(7L);
        s.setUserId(9L);
        s.setSignTime(LocalDateTime.of(2026, 12, 21, 9, 5, 30));
        when(activitySigninMapper.selectList(any())).thenReturn(List.of(s));
        when(userMapper.selectBatchIds(any())).thenReturn(List.of(user(9L, "小红", "20210002002")));

        MockHttpServletResponse response = new MockHttpServletResponse();
        service.exportSignins(7L, response);

        try (XSSFWorkbook workbook = new XSSFWorkbook(new ByteArrayInputStream(response.getContentAsByteArray()))) {
            Sheet sheet = workbook.getSheet("签到名单");
            assertThat(sheet.getColumnWidth(2)).isGreaterThanOrEqualTo(18 * 256);
            assertThat(sheet.getColumnWidth(3)).isGreaterThanOrEqualTo(21 * 256);
            assertThat(sheet.getRow(0).getCell(0).getStringCellValue()).isEqualTo("序号");
            assertThat(sheet.getRow(0).getCell(3).getStringCellValue()).isEqualTo("签到时间");
            Row row = sheet.getRow(1);
            assertThat(row.getCell(2).getStringCellValue()).isEqualTo("20210002002");
            assertThat(row.getCell(3).getStringCellValue()).isEqualTo("2026-12-21 09:05:30");
        }
    }

    @Test
    @DisplayName("活动不存在：抛出 404 业务异常，不写出文件")
    void exportMissingActivityThrowsNotFound() {
        when(activityMapper.selectById(99L)).thenReturn(null);

        MockHttpServletResponse response = new MockHttpServletResponse();
        assertThatThrownBy(() -> service.exportMembers(99L, response))
                .isInstanceOf(BizException.class)
                .satisfies(e -> assertThat(((BizException) e).getCode()).isEqualTo(404));
        assertThat(response.getContentAsByteArray()).isEmpty();
    }
}
