package com.campus.platform.module.lostfound.service;

import com.campus.platform.module.lostfound.entity.LostFound;
import java.util.*;
import java.time.Duration;
import java.util.regex.Pattern;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.io.ByteArrayInputStream;

/** Deterministic shortlist. Do not use a match as proof of ownership. */
public final class LostRanking {
    private LostRanking() {}
    private static final List<String> KINDS = List.of("校园卡","学生证","身份证","耳机","手机","平板","电脑","钥匙","钱包","水杯","雨伞","充电宝","眼镜","手表","背包","书本","笔袋","戒指","项链","手环","u盘","相机","门禁卡","充电器","帽子","外套","篮球","球拍","自行车","公交卡","饭盒","手套","手链","钢笔");
    private static final Pattern COLORS = Pattern.compile("[黑白红黄蓝绿粉灰紫橙棕银金]色?");
    private static String clean(String text) {
        return Objects.toString(text,"").toLowerCase(Locale.ROOT).replaceAll("[\\p{P}\\s]","")
            .replace("一卡通","校园卡").replace("饭卡","校园卡").replace("保温杯","水杯")
            .replace("书包","背包").replace("双肩包","背包").replace("airpods","耳机")
            .replace("图书馆","图文信息中心").replace("图文中心","图文信息中心")
            .replaceAll("丢失|遗失|丢了|捡到|拾到|拾得|招领|寻物|启事|一个|一只|一把|一张|一副|一部|我的|同学","");
    }
    private static String color(String text) {
        var match = COLORS.matcher(text);
        return match.find() ? match.group().substring(0,1) : "";
    }
    private static String kind(String text) {
        return KINDS.stream().filter(text::contains).findFirst().orElse("");
    }
    private static Set<String> terms(String text) {
        Set<String> result = new HashSet<>();
        for (int i=0;i+1<text.length();i++) result.add(text.substring(i,i+2));
        return result;
    }
    public record Score(int points,String reason) {}
    public static Score compare(LostFound a, LostFound b) {
        LostFound lost = a.getType()==0 ? a:b, found = a.getType()==0 ? b:a;
        String x=clean(lost.getTitle()), y=clean(found.getTitle());
        String first=x+clean(lost.getDescription()), second=y+clean(found.getDescription());
        String k=kind(x), l=kind(y);
        if (k.isEmpty()) k=kind(first);
        if (l.isEmpty()) l=kind(second);
        var bad=new Score(0,"");
        if (!k.isEmpty() && !l.isEmpty() && !k.equals(l)) return bad;
        Set<String> shared=terms(x);
        shared.retainAll(terms(y));
        boolean sameKind = !k.isEmpty() && k.equals(l);
        if (!sameKind && shared.size()<2 && !(x.equals(y) && x.length()>=2)) return bad;
        int points=sameKind ? 42:35;
        var reasons=new ArrayList<String>();
        reasons.add(sameKind ? "同为"+k : "物品名称相近");
        if (x.equals(y) && x.length()>2) points+=9;
        String c=color(first), d=color(second);
        if (!c.isEmpty() && !d.isEmpty()) {
            if (c.equals(d)) { points+=17; reasons.add("颜色相符"); }
            else points-=28;
        }
        String p=clean(lost.getLocation()), q=clean(found.getLocation());
        if (p.length()>=2 && q.length()>=2 && (p.contains(q)||q.contains(p) ||
                (p.length()>=3 && q.startsWith(p.substring(0,3))))) {
            points+=23; reasons.add("地点相近");
        }
        if (lost.getHappenTime()!=null && found.getHappenTime()!=null) {
            long minutes=Duration.between(lost.getHappenTime(),found.getHappenTime()).toMinutes();
            if (minutes < -120) return bad;
            if (minutes <= 1440) { points+=14; reasons.add("时间相近"); }
            else if (minutes > 43200) points-=16;
        }
        return new Score(points,String.join("、",reasons));
    }

    // Small RGB histogram on a subsampled first photo. Never fetch remote images.
    public static double[] histogram(String url) {
        if (url==null || !url.startsWith("data:image/") || url.length()>4_300_000) return null;
        try (var stream=new MemoryCacheImageInputStream(new ByteArrayInputStream(
                Base64.getDecoder().decode(url.substring(url.indexOf(',')+1))))) {
            var readers=ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) return null;
            var reader=readers.next();
            try {
                reader.setInput(stream,true,true);
                int w=reader.getWidth(0), h=reader.getHeight(0);
                if ((long)w*h>32000000) return null;
                var param=reader.getDefaultReadParam();
                int n=Math.max(1,Math.max(w,h)/64);
                param.setSourceSubsampling(n,n,0,0);
                var image=reader.read(0,param);
                double[] bins=new double[64];
                for (int y=0;y<image.getHeight();y++) for (int x=0;x<image.getWidth();x++) {
                    int rgb=image.getRGB(x,y);
                    bins[(rgb>>18 & 48) | (rgb>>12 & 12) | (rgb>>6 & 3)] += 1d/(image.getWidth()*image.getHeight());
                }
                return bins;
            } finally { reader.dispose(); }
        } catch (Exception ignored) { return null; }
    }
    public static boolean similar(double[] a, double[] b) {
        if (a==null || b==null) return false;
        double similarity=0;
        for (int i=0;i<a.length;i++) similarity+=Math.min(a[i],b[i]);
        return similarity>=0.76;
    }
}
