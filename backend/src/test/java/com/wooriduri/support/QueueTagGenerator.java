package com.wooriduri.support;

import java.util.ArrayDeque;
import java.util.Deque;

import com.wooriduri.account.RandomTagGenerator;
import com.wooriduri.account.TagGenerator;

/**
 * 테스트가 다음에 나올 태그를 정할 수 있는 태그 생성기.
 * 정해 둔 태그를 다 쓰면 무작위 태그를 낸다.
 */
public class QueueTagGenerator implements TagGenerator {

    private final Deque<String> queue = new ArrayDeque<>();
    private final RandomTagGenerator random = new RandomTagGenerator();

    public synchronized void willReturn(String... tags) {
        queue.clear();
        for (String tag : tags) {
            queue.addLast(tag);
        }
    }

    @Override
    public synchronized String next() {
        String tag = queue.pollFirst();
        return tag != null ? tag : random.next();
    }
}
