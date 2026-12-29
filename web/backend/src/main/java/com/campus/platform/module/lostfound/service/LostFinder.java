package com.campus.platform.module.lostfound.service;

import com.campus.platform.common.Constants;
import com.campus.platform.module.lostfound.entity.LostFound;
import com.campus.platform.module.lostfound.mapper.LostFoundMapper;
import com.campus.platform.module.message.service.IMessageService;
import com.campus.platform.module.upload.service.PublicationImages;
import com.campus.platform.utils.ImageListJson;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.support.TransactionTemplate;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class LostFinder {
    private final LostFoundMapper listings;
    private final PublicationImages pictures;
    private final IMessageService messages;
    private final TransactionTemplate transactions;

    public record Hit(LostFound item,int score,String reason) {}
    private static final Comparator<Hit> BEST=Comparator.comparingInt(Hit::score)
        .thenComparing(h -> h.item().getId()).reversed();

    private double[] cover(LostFound item) {
        try {
            return LostRanking.histogram(pictures.resolvePublic(ImageListJson.firstImage(item.getImages())));
        } catch (RuntimeException ignored) { return null; }
    }
    public List<Hit> find(LostFound query,Long draftPhoto) {
        var best=new PriorityQueue<>(BEST.reversed());
        long cursor=0;
        while (true) {
            var page=listings.candidates(1-query.getType(),query.getUserId(),cursor);
            for (var row : page) {
                var s=LostRanking.compare(query,row);
                if (s.points()>=30) best.add(new Hit(row,s.points(),s.reason()));
                if (best.size()>20) best.poll();
                cursor=row.getId();
            }
            if (page.size()<200) break;
        }
        double[] photo=draftPhoto==null ? cover(query) : LostRanking.histogram(listings.ownPhoto(query.getUserId(),draftPhoto));
        var hits = new ArrayList<Hit>();
        for (Hit hit : best.stream().sorted(BEST).toList()) {
            if (photo!=null && hits.size()<8) {
                String cover=listings.cover(hit.item().getId());
                hit.item().setImages(cover);
                if (LostRanking.similar(photo,cover(hit.item()))) hit=new Hit(hit.item(),hit.score()+12,hit.reason()+"、图片配色相近");
            }
            hits.add(hit);
        }
        hits.sort(BEST);
        return hits;
    }

    @Scheduled(initialDelay=8000,fixedDelay=15000)
    public void process() {
        for (long id:listings.nextMatches()) {
            try {
                transactions.executeWithoutResult(status -> {
                    if (listings.dequeue(id)==0) return;
                    LostFound item=listings.selectById(id);
                    if (item==null || !Objects.equals(item.getAuditStatus(),Constants.AUDIT_PASS)
                            || !Objects.equals(item.getStatus(),Constants.LF_DOING)) return;
                    for (var hit:find(item,null).stream().filter(h -> h.score()>=64).limit(3).toList()) {
                        LostFound lost=item.getType()==0 ? item : hit.item();
                        LostFound found=item.getType()==1 ? item : hit.item();
                        if (listings.recordPair(lost.getId(),found.getId(),hit.score())==0) continue;
                        messages.send(lost.getUserId(),Constants.MSG_INTERACT,"可能找到了你的物品",
                            hit.reason()+"。请查看拾物信息，核实后再认领。",Constants.BIZ_LOSTFOUND,found.getId());
                        messages.send(found.getUserId(),Constants.MSG_INTERACT,"发现相似寻物启事",
                            hit.reason()+"。请通过站内私信核实物品特征。",Constants.BIZ_LOSTFOUND,lost.getId());
                    }
                });
            } catch (RuntimeException e) {
                listings.retry(id);
                log.warn("失物匹配任务暂未完成，记录 {}",id,e);
            }
        }
    }
}
