import os
import redis
import json
import hashlib
import time
from typing import List, Optional
from utils.logger import get_logger

logger = get_logger(__name__)

class RedisClient:
    MAX_FEED_SCOPES = 256
    MAX_FEED_PAGES_PER_SCOPE = 5

    def __init__(self):
        url = os.getenv("REDIS_URL")
        if not url:
            logger.warning("REDIS_URL not found in environment. Redis features disabled.")
            self.client = None
            return
            
        try:
            # Handle possible quotes in REDIS_URL from .env
            url = url.strip('"').strip("'")
            self.client = redis.from_url(url, decode_responses=True)
            self.client.ping()
            logger.info("Connected to Redis successfully.")
        except Exception as e:
            logger.error(f"Failed to connect to Redis: {e}")
            self.client = None

    def push_event(self, event: dict, limit: int = 100):
        if not self.client: return
        try:
            event_json = json.dumps(event)
            self.client.lpush("pipeline_events", event_json)
            self.client.ltrim("pipeline_events", 0, limit - 1)
        except Exception as e:
            logger.error(f"Redis lpush failed: {e}")

    def get_events(self, limit: int = 100):
        if not self.client: return []
        try:
            events = self.client.lrange("pipeline_events", 0, limit - 1)
            # Return in chronological order
            return [json.loads(e) for e in reversed(events)]
        except Exception as e:
            logger.error(f"Redis lrange failed: {e}")
            return []

    def clear_events(self):
        if not self.client: return
        try:
            self.client.delete("pipeline_events")
        except Exception as e:
            logger.error(f"Redis delete events failed: {e}")

    def clear_cache(self, prefix: str = "recent_feed_"):
        if not self.client: return
        try:
            deleted = 0
            batch = []
            for key in self.client.scan_iter(match=f"{prefix}*", count=500):
                batch.append(key)
                if len(batch) == 500:
                    deleted += self.client.delete(*batch)
                    batch.clear()
            if batch:
                deleted += self.client.delete(*batch)
            if deleted:
                logger.info(f"Cleared {deleted} cache keys with prefix '{prefix}'")
        except Exception as e:
            logger.error(f"Redis clear_cache failed: {e}")

    @staticmethod
    def _feed_version_key(topic: str) -> str:
        normalized = topic.strip().casefold()
        digest = hashlib.sha256(normalized.encode("utf-8")).hexdigest()[:20]
        return f"feed:v1:g:topic:{digest}"

    def get_feed_generation(
        self, topics: Optional[List[str]] = None, global_scope: bool = False
    ) -> Optional[str]:
        if not self.client:
            return None
        try:
            if global_scope or not topics:
                values = self.client.mget(["feed:v1:g:global"])
            else:
                keys = [self._feed_version_key(topic) for topic in sorted(set(topics))]
                values = self.client.mget(keys)
            return ".".join(str(value or 0) for value in values)
        except Exception as e:
            logger.error(f"Redis feed generation read failed: {e}")
            return None

    def bump_feed_generation(
        self, topics: Optional[List[str]] = None, global_scope: bool = False
    ) -> bool:
        if not self.client:
            return False
        try:
            keys = []
            if topics:
                keys.extend(self._feed_version_key(topic) for topic in sorted(set(topics)))
            if global_scope or not keys:
                keys.append("feed:v1:g:global")
            pipe = self.client.pipeline(transaction=True)
            for key in keys:
                pipe.incr(key)
            pipe.execute()
            return True
        except Exception as e:
            logger.error(f"Redis feed generation update failed: {e}")
            return False

    @staticmethod
    def _feed_page_key(scope: str, page: str) -> str:
        return f"feed:v1:page:{scope}:{page}"

    def get_feed_page(self, scope: str, page: str) -> Optional[str]:
        if not self.client:
            return None
        try:
            data_key = self._feed_page_key(scope, page)
            value = self.client.get(data_key)
            if value is not None:
                self.client.zadd(f"feed:v1:index:{scope}", {data_key: time.time()})
                self.client.zadd("feed:v1:scopes", {scope: time.time()})
            return value
        except Exception as e:
            logger.error(f"Redis feed page read failed: {e}")
            return None

    def set_feed_page(
        self, scope: str, page: str, value: str, ttl: int, max_pages: int = 5
    ) -> bool:
        if not self.client:
            return False
        try:
            data_key = self._feed_page_key(scope, page)
            index_key = f"feed:v1:index:{scope}"
            scopes_key = "feed:v1:scopes"
            script = """
                local data_key = KEYS[1]
                local index_key = KEYS[2]
                local scopes_key = KEYS[3]
                local now = tonumber(ARGV[1])
                local ttl = tonumber(ARGV[2])
                local max_pages = tonumber(ARGV[3])
                local max_scopes = tonumber(ARGV[4])
                local scope = ARGV[5]
                redis.call('SET', data_key, ARGV[6], 'EX', ttl)
                redis.call('ZADD', index_key, now, data_key)
                redis.call('EXPIRE', index_key, ttl)
                redis.call('ZREMRANGEBYSCORE', index_key, '-inf', now - ttl)
                while redis.call('ZCARD', index_key) > max_pages do
                    local oldest = redis.call('ZPOPMIN', index_key, 1)
                    if #oldest > 0 then
                        redis.call('DEL', oldest[1])
                    end
                end
                redis.call('ZADD', scopes_key, now, scope)
                while redis.call('ZCARD', scopes_key) > max_scopes do
                    local oldest_scope = redis.call('ZPOPMIN', scopes_key, 1)
                    if #oldest_scope > 0 then
                        local old_index = 'feed:v1:index:' .. oldest_scope[1]
                        local old_pages = redis.call('ZRANGE', old_index, 0, -1)
                        for _, old_page in ipairs(old_pages) do
                            redis.call('DEL', old_page)
                        end
                        redis.call('DEL', old_index)
                    end
                end
                return 1
            """
            self.client.eval(
                script,
                3,
                data_key,
                index_key,
                scopes_key,
                time.time(),
                max(1, ttl),
                min(max(1, max_pages), self.MAX_FEED_PAGES_PER_SCOPE),
                self.MAX_FEED_SCOPES,
                scope,
                value,
            )
            return True
        except Exception as e:
            logger.error(f"Redis feed page write failed: {e}")
            return False

    def get(self, key: str) -> Optional[str]:
        """Exception-safe GET operation."""
        if not self.client: return None
        try:
            return self.client.get(key)
        except Exception as e:
            logger.error(f"Redis GET failed: {e}")
            return None

    def setex(self, key: str, ttl: int, value: str) -> bool:
        """Exception-safe SETEX operation."""
        if not self.client: return False
        try:
            self.client.setex(key, ttl, value)
            return True
        except Exception as e:
            logger.error(f"Redis SETEX failed: {e}")
            return False

redis_client = RedisClient()

