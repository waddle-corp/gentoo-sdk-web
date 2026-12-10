import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { getImwebProductId } from '../src/utils/imwebProductId.mjs';

for (const domain of ['injurypro.imweb.me', 'injurypro.co.kr']) {
    test(`keeps Imweb board post IDs out of product context on ${domain}`, () => {
        for (const mode of ['view', 'write', 'reply', '']) {
            for (const query of [
                `bmode=${mode}&idx=175977705`,
                `idx=175977705&bmode=${mode}&t=board&q=search`,
            ]) {
                assert.equal(getImwebProductId(new URL(`https://${domain}/20/?${query}`)), null);
            }
        }
        assert.equal(getImwebProductId(new URL(`https://${domain}/15/?idx=176903884&t=board`)), null);
    });
}

test('preserves real Imweb product IDs without board context', () => {
    for (const path of ['/shop_view/?idx=42', '/custom-product/?idx=42&utm_source=search']) {
        assert.equal(getImwebProductId(new URL(`https://shop.example${path}`)), '42');
    }
});

test('keeps home, lists, and new posts without a product ID', () => {
    for (const path of ['/', '/service', '/15', '/15/?page=2', '/15/?bmode=write', '/shop/?idx=']) {
        assert.equal(getImwebProductId(new URL(`https://shop.example${path}`)), null);
    }
});

for (const entry of ['floating-sdk-imweb.js', 'floating-sdk-imweb-modal.js']) {
    test(`${entry}: classifies board routes before Boot Config overrides`, () => {
        const source = readFileSync(new URL(`../src/${entry}`, import.meta.url), 'utf8')
            .replace(/^import[\s\S]*?;\s*/gm, '');
        const SDK = runInNewContext(
            `${source.slice(0, source.indexOf('window.FloatingButton ='))}\nFloatingButton;`,
            { URL, getImwebProductId },
        );
        const sdk = Object.create(SDK.prototype);
        for (const query of ['bmode=view&idx=175977705', 'bmode=write&idx=175977705', 'idx=175977705&t=board']) {
            assert.equal(sdk.getProductNo(`https://injurypro.co.kr/20/?${query}`), null);
            assert.equal(sdk.displayLocation, 'HOME');
        }
        assert.equal(sdk.getProductNo('https://shop.example/shop_view/?idx=42'), '42');
        assert.equal(sdk.displayLocation, 'PRODUCT_DETAIL');
    });
}
