package com.campus.platform.utils;

import org.junit.jupiter.api.Test;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import static org.junit.jupiter.api.Assertions.*;

class ConcurrentPageCountTest {
    @Test
    void onlyOverlappingUnfilteredQueriesShareTheSameCount() throws Exception {
        var counts = new ConcurrentPageCount();
        var started = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var calls = new AtomicInteger();
        try (var pool = java.util.concurrent.Executors.newVirtualThreadPerTaskExecutor()) {
            var first = pool.submit(() -> counts.page(1, 5, true, () -> {
                calls.incrementAndGet();
                started.countDown();
                try {
                    if (!release.await(5, TimeUnit.SECONDS)) throw new AssertionError("timeout");
                } catch (InterruptedException e) {
                    throw new AssertionError(e);
                }
                return 11;
            }));
            assertTrue(started.await(3, TimeUnit.SECONDS));
            var waiter = pool.submit(() -> counts.page(2, 10, true, calls::incrementAndGet));
            try {
                assertTrue(counts.page(1, 10, false, calls::incrementAndGet).searchCount());
                // The waiting task blocks until the first count completes.
                assertThrows(java.util.concurrent.TimeoutException.class, () -> waiter.get(100, TimeUnit.MILLISECONDS));
            } finally {
                release.countDown();
            }
            assertEquals(3, first.get().getPages());
            assertEquals(2, waiter.get().getPages());
            assertEquals(1, calls.get());
            assertEquals(14, counts.page(1, 5, true, () -> 14).getTotal());
        }
    }

    @Test
    void failedReadsNeverPoisonLaterRequests() {
        var counts = new ConcurrentPageCount();
        assertThrows(IllegalStateException.class, () -> counts.page(1, 10, true, () -> {
            throw new IllegalStateException();
        }));
        assertEquals(12, counts.page(1, 10, true, () -> 12).getTotal());
    }
}
