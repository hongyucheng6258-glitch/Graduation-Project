package com.campus.platform.utils;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.LongSupplier;

/** One instance per public, unfiltered list. Only overlapping reads share a count, no TTL. */
public final class ConcurrentPageCount {
    private final AtomicReference<CompletableFuture<Long>> running = new AtomicReference<>();

    public <T> Page<T> page(int page, int size, boolean unfiltered, LongSupplier count) {
        if (!unfiltered || TransactionSynchronizationManager.isActualTransactionActive()) return new Page<>(page, size);
        var next = new CompletableFuture<Long>();
        var current = running.compareAndExchange(null, next);
        if (current != null) return new Page<T>(page, size, false).setTotal(current.join());
        try {
            long total = count.getAsLong();
            next.complete(total);
            return new Page<T>(page, size, false).setTotal(total);
        } catch (RuntimeException | Error error) {
            next.completeExceptionally(error);
            throw error;
        } finally {
            running.compareAndSet(next, null);
        }
    }
}
