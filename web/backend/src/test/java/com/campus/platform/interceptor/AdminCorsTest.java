package com.campus.platform.interceptor;

import com.campus.platform.common.GlobalExceptionHandler;
import com.campus.platform.config.WebMvcConfig;
import com.campus.platform.module.admin.service.AdminPermissionService;
import com.campus.platform.module.ai.faq.AdminFaqController;
import com.campus.platform.module.ai.faq.IFaqService;
import com.campus.platform.module.auth.service.TokenService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.junit.jupiter.web.SpringJUnitWebConfig;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.servlet.config.annotation.EnableWebMvc;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringJUnitWebConfig
@TestPropertySource(properties = "security.trusted-origins=http://localhost:15174")
class AdminCorsTest {
    private static final String STATUS = "/api/admin/ai/agent/faqs/1/status";
    private static final String ORIGIN = "http://localhost:15174";

    @Configuration(proxyBeanMethods = false)
    @EnableWebMvc
    @Import(GlobalExceptionHandler.class)
    static class Config {
        @Bean
        WebMvcConfig webMvcConfig() {
            var tokens = mock(TokenService.class);
            when(tokens.adminId(null)).thenReturn(null);
            var admin = new AdminInterceptor(tokens, mock(AdminPermissionService.class));
            return new WebMvcConfig(mock(LoginInterceptor.class), admin, mock(MaintenanceInterceptor.class));
        }

        @Bean
        IFaqService faqs() {
            return mock(IFaqService.class);
        }

        @Bean
        AdminFaqController faqController(IFaqService faqs) {
            return new AdminFaqController(faqs, mock(AdminPermissionService.class));
        }
    }

    private MockMvc mvc;

    @BeforeEach
    void setUp(@Autowired WebApplicationContext context) {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void trustedPreflightAllowsFaqStatusChange() throws Exception {
        mvc.perform(options(STATUS).header("Origin", ORIGIN)
                        .header("Access-Control-Request-Method", "PATCH")
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", ORIGIN))
                .andExpect(header().string("Access-Control-Allow-Methods", containsString("PATCH")));
    }

    @Test
    void preflightStillRequiresTrustedOrigin() throws Exception {
        mvc.perform(options(STATUS).header("Origin", "https://other.example.invalid")
                        .header("Access-Control-Request-Method", "PATCH"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }

    @Test
    void actualStatusChangeStillRequiresAdminLogin(@Autowired IFaqService faqs) throws Exception {
        mvc.perform(patch(STATUS).header("Origin", ORIGIN)
                        .contentType("application/json").content("{\"enabled\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(401));
        verifyNoInteractions(faqs);
    }
}
