package com.sushishop.shared.config;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.transaction.TransactionAwareCacheManagerProxy;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class TransactionalCacheTest {

    private final Cache redisCache = Mockito.mock(Cache.class);
    private final CacheManager redisCacheManager = Mockito.mock(CacheManager.class);
    private final CacheManager cacheManager = new TransactionAwareCacheManagerProxy(
            new FailSafeCacheManager(redisCacheManager, new RedisConfig().errorHandler()));

    @AfterEach
    void tearDown() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void shouldEvictOnlyAfterCommit() {
        when(redisCacheManager.getCache("users")).thenReturn(redisCache);
        TransactionSynchronizationManager.initSynchronization();

        cacheManager.getCache("users").evict("anton@example.com");

        verify(redisCache, never()).evict("anton@example.com");
        commit();
        verify(redisCache).evict("anton@example.com");
    }

    @Test
    void shouldNotFailCommitWhenRedisIsDown() {
        when(redisCacheManager.getCache("users")).thenReturn(redisCache);
        var redisDown = new RedisConnectionFailureException("Redis unavailable");
        doThrow(redisDown).when(redisCache).evict("anton@example.com");
        doThrow(redisDown).when(redisCache).put("anton@example.com", "value");
        TransactionSynchronizationManager.initSynchronization();

        cacheManager.getCache("users").put("anton@example.com", "value");
        cacheManager.getCache("users").evict("anton@example.com");

        assertThatCode(this::commit).doesNotThrowAnyException();
    }

    private void commit() {
        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
    }
}
