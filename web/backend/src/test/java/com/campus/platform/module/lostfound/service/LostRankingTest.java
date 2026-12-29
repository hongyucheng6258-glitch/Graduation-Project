package com.campus.platform.module.lostfound.service;

import com.campus.platform.module.lostfound.entity.LostFound;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class LostRankingTest {
    private static LostFound item(int type, String title, String place, int hour) {
        var row = new LostFound();
        row.setTitle(title);
        row.setLocation(place);
        row.setType(type);
        row.setHappenTime(LocalDateTime.of(2026, 11, 9, 10, 0).plusHours(hour));
        return row;
    }

    @Test
    void titleTakesPriorityOverIncidentalObjectsAndTimeIsDirectional() {
        var lost = item(0, "蓝色双肩包", "图书馆", 0);
        lost.setDescription("里面有校园卡和一副耳机");
        var found = item(1, "捡到蓝色书包", "图文中心", 2);
        var score = LostRanking.compare(lost, found);
        assertThat(score.points()).isGreaterThanOrEqualTo(64);
        assertThat(score).isEqualTo(LostRanking.compare(found, lost));
        assertThat(LostRanking.compare(lost, item(1, "蓝色背包", "图书馆", -4)).points()).isZero();
        assertThat(LostRanking.compare(lost, item(1, "蓝色耳机", "图书馆", 1)).points()).isZero();
        assertThat(LostRanking.compare(lost, item(1, "红色书包", "图书馆", 2)).points()).isLessThan(64);
    }

    private static String swatch(int rgb) throws Exception {
        var image = new BufferedImage(80, 80, BufferedImage.TYPE_INT_RGB);
        for (int i = 0; i < 80; i++) for (int j = 0; j < 80; j++) image.setRGB(i, j, rgb);
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(image, "png", bytes);
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(bytes.toByteArray());
    }

    @Test
    void photoEvidenceIsOptionalAndLocal() throws Exception {
        var blue = LostRanking.histogram(swatch(0x1010f0));
        assertThat(LostRanking.similar(blue, LostRanking.histogram(swatch(0x1313ec)))).isTrue();
        assertThat(LostRanking.similar(blue, LostRanking.histogram(swatch(0xef2020)))).isFalse();
        assertThat(LostRanking.histogram("https://example.invalid/photo")).isNull();
        assertThat(LostRanking.histogram("data:image/png;base64,broken")).isNull();
    }

    private static Set<String> bigrams(String text) {
        var tokens = new HashSet<String>();
        for (int i = 1; i < text.length(); i++) tokens.add(text.substring(i-1, i+1));
        return tokens;
    }
    private static boolean byTitle(String a, String b) {
        var x = bigrams(a);
        var y = bigrams(b);
        int total = x.size() + y.size();
        x.retainAll(y);
        return 2.0 * x.size() / total >= 0.5;
    }
    private static final class Metrics {
        int tp, fp, fn, tn;
        void count(boolean matched, boolean relevant) {
            if (matched && relevant) tp++;
            else if (matched) fp++;
            else if (relevant) fn++;
            else tn++;
        }
        void report(String name) {
            System.out.printf("LOST %s TP=%d FP=%d FN=%d TN=%d%n", name, tp, fp, fn, tn);
        }
    }

    @Test
    void compareNotificationThresholdWithTitleDiceOnFixedSyntheticPairs() {
        var lost = List.of(
            item(0,"我的白色耳机","体育馆",0), item(0,"蓝牙耳机","图书馆",6),
            item(0,"黑色折叠雨伞","餐厅",0), item(0,"粉色雨伞","明理园",24),
            item(0,"校园卡","图书馆",0), item(0,"学生证","精工园",2),
            item(0,"白色保温杯","明理园",26), item(0,"蓝色水杯","操场",0),
            item(0,"红色双肩包","图书馆",2), item(0,"钥匙","西南大门",3),
            item(0,"黑色钱包","教学楼",3), item(0,"银色手链","三鉴湖",10)
        );
        // The first twelve correspond by index. The last four are distinct, similar objects.
        var found = List.of(
            item(1,"白色AirPods","体育馆北门",1), item(1,"黑色耳机","图文信息中心",7),
            item(1,"黑色折叠雨伞","餐厅门口",2), item(1,"粉色雨伞","明理园",26),
            item(1,"拾得一卡通","图文中心",3), item(1,"学生证","精工园",4),
            item(1,"白色水杯","明理园二楼",27), item(1,"蓝色水杯","操场",1),
            item(1,"捡到一个红色书包","图书馆一楼",4), item(1,"一串钥匙","校门口",4),
            item(1,"黑色钱包","教学楼",5), item(1,"银色手链","湖边",14),
            item(1,"蓝牙耳机","图书馆", -22), item(1,"黑色折叠雨伞","生活区",110),
            item(1,"校园卡","图书馆",10), item(1,"白色耳机","办公楼",6)
        );
        var baseline = new Metrics();
        var combined = new Metrics();
        for (int i = 0; i < lost.size(); i++) {
            for (int j = 0; j < found.size(); j++) {
                var a = lost.get(i);
                var b = found.get(j);
                baseline.count(byTitle(a.getTitle(), b.getTitle()), i == j);
                combined.count(LostRanking.compare(a,b).points() >= 64, i == j);
            }
        }
        baseline.report("title");
        combined.report("multi");
        assertThat(combined.tp).isGreaterThanOrEqualTo(10);
        assertThat(combined.fp).isLessThanOrEqualTo(4);
    }
}
