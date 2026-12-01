package com.sushishop.shared.config;

import org.jspecify.annotations.NonNull;
import org.jspecify.annotations.Nullable;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.interceptor.CacheErrorHandler;

import java.util.Collection;

record FailSafeCacheManager(CacheManager delegate, CacheErrorHandler errorHandler) implements CacheManager {

    @Override
    public @Nullable Cache getCache(@NonNull String name) {
        var cache = delegate.getCache(name);
        return cache == null ? null : new FailSafeCache(cache, errorHandler);
    }

    @Override
    public @NonNull Collection<String> getCacheNames() {
        return delegate.getCacheNames();
    }
}
