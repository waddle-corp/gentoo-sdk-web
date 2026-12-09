import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function harness(path, { modal = false, callbacks, partnerId } = {}) {
    const listeners = new Map();
    const sandbox = {
        window: { addEventListener(name, callback) {
            const handlers = listeners.get(name) ?? [];
            handlers.push(callback);
            listeners.set(name, handlers);
        } },
        document: {},
        sessionStorage: { setItem() {} },
    };
    let source = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
        .replace(/^import[\s\S]*?;\s*/gm, '');
    let instance;
    if (modal) {
        source = source.replace('export const setupEventListenersModal', 'const setupEventListenersModal');
        const setup = runInNewContext(`${source}\nsetupEventListenersModal;`, sandbox);
        instance = { eventCallback: callbacks, partnerId };
        setup(instance, {});
    } else {
        source = source.slice(0, source.indexOf('window.FloatingButton ='));
        const SDK = runInNewContext(`${source}\nFloatingButton;`, sandbox);
        instance = Object.assign(Object.create(SDK.prototype), { eventCallback: callbacks, partnerId });
        instance.setupEventListeners({});
    }
    assert.equal(listeners.get('message')?.length, 1);
    return { instance, send: (data) => listeners.get('message')[0]({ data }) };
}

const modalPath = 'src/utils/setupEventListenersModal.js';
const events = [
    [{ userSentMessageState: true }, 'userSentMessage', []],
    [{ formSubmittedState: true, firstAnswer: 'qa-first', secondAnswer: 'qa-second' }, 'formSubmitted', [{ p1: 'qa-first', p2: 'qa-second' }]],
    [{ preInputSubmittedState: true, step1: 'qa-step-one' }, 'preInputSubmitted', [{ step1: 'qa-step-one' }]],
    [{ preInputSubmittedState: true, step2: 'qa-step-two' }, 'preInputSubmitted', [{ step2: 'qa-step-two' }]],
];
const invalidCallbacks = [undefined, null, {}, {
    userSentMessage: null, formSubmitted: null, preInputSubmitted: null,
}, {
    userSentMessage: true, formSubmitted: 'not-a-function', preInputSubmitted: {},
}];
const plain = (value) => JSON.parse(JSON.stringify(value));

for (const partnerId of ['qa-imweb', 'qa-godomall', 'qa-cafe24']) {
    test(`${partnerId}: modal events tolerate absent and non-function callbacks`, () => {
        for (const callbacks of invalidCallbacks) {
            const { send } = harness(modalPath, { modal: true, callbacks, partnerId });
            for (const [data] of events) assert.doesNotThrow(() => send(data));
        }
    });
}

test('modal callbacks retain arguments, receiver and exactly one invocation', () => {
    const calls = [];
    const callbacks = Object.fromEntries(['formSubmitted', 'preInputSubmitted', 'userSentMessage'].map((key) =>
        [key, function (...args) { calls.push({ key, receiver: this, args }); }]));
    const { send } = harness(modalPath, { modal: true, callbacks });
    for (const [data, key, args] of events) {
        calls.length = 0;
        send(data);
        assert.equal(calls.length, 1);
        assert.equal(calls[0].key, key);
        assert.equal(calls[0].receiver, callbacks);
        assert.deepEqual(plain(calls[0].args), args);
    }
    calls.length = 0;
    send({ preInputSubmittedState: true });
    send({ userSentMessageState: false, formSubmittedState: false });
    assert.equal(calls.length, 0);
});

for (const path of ['src/floating-sdk-imweb.js', 'src/floating-sdk-godomall.js',
    'src/floating-sdk-cafe24-glacier.js', 'floating-button-sdk-cafe24.js']) {
    test(`${path}: desktop form events tolerate missing callbacks and preserve registered callbacks`, () => {
        const data = events[1][0];
        for (const callbacks of invalidCallbacks) {
            const { send } = harness(path, { callbacks });
            assert.doesNotThrow(() => send(data));
        }
        const calls = [];
        const callbacks = { formSubmitted(...args) { calls.push({ receiver: this, args }); } };
        const { send } = harness(path, { callbacks });
        send(data);
        assert.equal(calls.length, 1);
        assert.equal(calls[0].receiver, callbacks);
        assert.deepEqual(plain(calls[0].args), events[1][2]);
    });
}

for (const [customer, partnerId] of [['CKD Healthcare', '67f487a8db6583cc1d270858'],
    ['Fastfive', '67615284c5ff44110dbc6613']]) {
    test(`${customer}: generic SDK callback registration and payloads remain intact`, () => {
        const callbacks = { formSubmitted: null, preInputSubmitted: null, userSentMessage: null };
        const { instance, send } = harness('src/floating-sdk.js', { callbacks, partnerId });
        for (const [data] of events) assert.doesNotThrow(() => send(data));
        const calls = [];
        for (const [method, key] of [['getFormSubmittedEvent', 'formSubmitted'],
            ['getPreInputSubmittedEvent', 'preInputSubmitted'], ['getUserSentMessageEvent', 'userSentMessage']]) {
            instance[method](function (...args) { calls.push({ key, receiver: this, args }); });
        }
        for (const [data, key, args] of events) {
            calls.length = 0;
            send({ ...data, scenarioKey: 'office' });
            assert.equal(calls.length, 1);
            assert.equal(calls[0].key, key);
            assert.equal(calls[0].receiver, callbacks);
            const expected = key === 'formSubmitted' ? [{ ...args[0], scenarioKey: 'office' }] : args;
            assert.deepEqual(plain(calls[0].args), expected);
        }
    });
}

test('CKD Healthcare mobile retains registered callbacks through the shared handler', () => {
    const calls = [];
    const callbacks = { userSentMessage() { calls.push(this); } };
    const { send } = harness(modalPath, { modal: true, callbacks, partnerId: '67f487a8db6583cc1d270858' });
    send({ userSentMessageState: true });
    assert.deepEqual(calls, [callbacks]);
});

for (const [partnerId, hostname, width, expected] of [
    ['67f487a8db6583cc1d270858', 'ckdhcmall.co.kr', 1280, 'gentoo/floating.js'],
    ['67f487a8db6583cc1d270858', 'ckdhcmall.co.kr', 390, 'gentoo-modal/floating-modal.js'],
    ['67615284c5ff44110dbc6613', 'www.fastfive.co.kr', 1280, 'gentoo/floating.js'],
    ['67615284c5ff44110dbc6613', 'www.fastfive.co.kr', 390, 'gentoo/floating.js'],
]) {
    test(`${hostname} at ${width}px retains its SDK loading route`, () => {
        const inserted = [];
        const listeners = {};
        const document = {
            readyState: 'loading',
            createElement: () => ({}),
            getElementsByTagName: () => [{ parentNode: { insertBefore: (script) => inserted.push(script) } }],
        };
        const window = {
            location: { hostname }, innerWidth: width,
            addEventListener: (name, callback) => { listeners[name] = callback; },
        };
        runInNewContext(readFileSync(new URL('../sdk.js', import.meta.url), 'utf8'), {
            window, document, navigator: { userAgent: width < 601 ? 'iPhone' : 'desktop' },
        });
        window.GentooIO('boot', { partnerId });
        listeners.DOMContentLoaded();
        assert.equal(inserted.length, 1);
        assert.equal(inserted[0].src, `https://sdk.gentooai.com/dist/${expected}`);
    });
}
