package com.wooriduri.account;

import java.security.SecureRandom;

import org.springframework.stereotype.Component;

@Component
public class RandomTagGenerator implements TagGenerator {

    private final SecureRandom random = new SecureRandom();

    @Override
    public String next() {
        return String.format("%04d", random.nextInt(10_000));
    }
}
