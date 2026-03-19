/**
 * converter.test.ts
 * 纯函数单元测试 —— 不依赖 VS Code API，可直接用 mocha 运行
 */

import * as assert from 'assert'
import { convertValue, formatResult, convertText, DEFAULT_CONFIG } from '../converter'

describe('convertValue: px → rpx', () => {
    it('rpxRatio=750, viewportWidth=750 时，1px → 1rpx（需求 3.1）', () => {
        const config = { ...DEFAULT_CONFIG, rpxRatio: 750, viewportWidth: 750 }
        const result = convertValue(1, 'px', 'rpx', config)
        assert.strictEqual(result, 1)
    })

    it('rpxRatio=750, viewportWidth=1920 时，1px → 0.390625rpx（需求 3.2）', () => {
        const config = { ...DEFAULT_CONFIG, rpxRatio: 750, viewportWidth: 1920 }
        const result = convertValue(1, 'px', 'rpx', config)
        // 1 / (1920/750) = 750/1920 = 0.390625
        assert.strictEqual(result, 750 / 1920)
    })
})

describe('formatResult: 保留最多 4 位小数，去除末尾零（需求 3.3）', () => {
    it('0.390625 → "0.3906"（截断到 4 位）', () => {
        assert.strictEqual(formatResult(750 / 1920), '0.3906')
    })

    it('整数结果不含小数点：1 → "1"', () => {
        assert.strictEqual(formatResult(1), '1')
    })

    it('末尾零被去除：1.5000 → "1.5"', () => {
        assert.strictEqual(formatResult(1.5), '1.5')
    })

    it('0.1 → "0.1"（无末尾零）', () => {
        assert.strictEqual(formatResult(0.1), '0.1')
    })
})

describe('convertText: px → rpx 文本转换', () => {
    it('rpxRatio=750, viewportWidth=750 时，"1px" → "1rpx"', () => {
        const config = { ...DEFAULT_CONFIG, rpxRatio: 750, viewportWidth: 750 }
        const result = convertText('1px', 'rpx', config)
        assert.ok(result !== null)
        assert.strictEqual(result.convertedText, '1rpx')
        assert.strictEqual(result.matchCount, 1)
    })

    it('rpxRatio=750, viewportWidth=1920 时，"1px" → "0.3906rpx"', () => {
        const config = { ...DEFAULT_CONFIG, rpxRatio: 750, viewportWidth: 1920 }
        const result = convertText('1px', 'rpx', config)
        assert.ok(result !== null)
        assert.strictEqual(result.convertedText, '0.3906rpx')
    })

    it('无 px 值时返回 null', () => {
        const result = convertText('no px here', 'rpx', DEFAULT_CONFIG)
        assert.strictEqual(result, null)
    })
})
