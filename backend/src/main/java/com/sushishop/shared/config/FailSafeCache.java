package com.sushishop.shared.config;

import org.jspecify.annotations.NonNull;
import org.jspecify.annotations.Nullable;
import org.springframework.cache.Cache;
import org.springframework.cache.interceptor.CacheErrorHandler;

import java.util.concurrent.Callable;

record FailSafeCache(Cache delegate, CacheErrorHandler errorHandler) implements Cache {

    @Override
    public @NonNull String getName() {
        return delegate.getName();
    }

    @Override
    public @NonNull Object getNativeCache() {
        return delegate.getNativeCache();
    }

    @Override
    public @Nullable ValueWrapper get(@NonNull Object key) {
        return delegate.get(key);
    }

    @Override
    public <T> @Nullable T get(@NonNull Object key, @Nullable Class<T> type) {
        return delegate.get(key, type);
    }

    @Override
    public <T> @Nullable T get(@NonNull Object key, @NonNull Callable<T> valueLoader) {
        return delegate.get(key, valueLoader);
    }

    @Override
    public void put(@NonNull Object key, @Nullable Object value) {
        try {
            delegate.put(key, value);
        } catch (RuntimeException e) {
            errorHandler.handleCachePutError(e, delegate, key, value);
        }
    }

    @Override
    public void evict(@NonNull Object key) {
        try {
            delegate.evict(key);
        } catch (RuntimeException e) {
            errorHandler.handleCacheEvictError(e, delegate, key);
        }
    }

    @Override
    public void clear() {
        try {
            delegate.clear();
        } catch (RuntimeException e) {
            errorHandler.handleCacheClearError(e, delegate);
        }
    }
}
