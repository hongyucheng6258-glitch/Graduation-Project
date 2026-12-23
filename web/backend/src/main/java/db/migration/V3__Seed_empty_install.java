package db.migration;

import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.EncodedResource;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;

/** Seed Flyway-created databases only. Never replay defaults on an existing Compose installation. */
public class V3__Seed_empty_install extends BaseJavaMigration {
    @Override
    public void migrate(Context context) throws Exception {
        Connection db = context.getConnection();
        try (var query = db.createStatement();
             var rows = query.executeQuery("""
                     SELECT 1 FROM flyway_schema_history
                     WHERE version='1' AND type='SQL' AND success=1
                     """)) {
            if (!rows.next()) return;
        }
        // A baseline marker may represent a partial legacy installation with no optional tables.
        try (var query = db.createStatement();
             var rows = query.executeQuery("""
                     SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM admin)
                       AND NOT EXISTS (SELECT 1 FROM `user`)
                       AND NOT EXISTS (SELECT 1 FROM prompt_template)
                       AND NOT EXISTS (SELECT 1 FROM draw_game_word)
                       AND NOT EXISTS (SELECT 1 FROM ai_faq)
                     """)) {
            if (!rows.next()) return;
        }
        for (String file : new String[]{"seed/v3_defaults.sql",
                "2026-11-16-practice-template.sql", "2026-12-07-faq-seed.sql"}) {
            var script = new ClassPathResource("db/" + file);
            ScriptUtils.executeSqlScript(db, new EncodedResource(script, StandardCharsets.UTF_8));
        }
        String initialPassword = System.getenv("CAMPUS_INITIAL_ADMIN_PASSWORD");
        if (initialPassword != null && !initialPassword.isBlank()) {
            try (var insert = db.prepareStatement("""
                    INSERT INTO admin(username,password,nickname,role) VALUES('admin',?,'超级管理员','super')
                    """)) {
                insert.setString(1, new BCryptPasswordEncoder().encode(initialPassword));
                insert.executeUpdate();
            }
        }
    }
}
