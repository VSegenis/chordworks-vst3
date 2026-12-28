// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
#include "Page.h"
#import <WebKit/WebKit.h>

static WKWebView* findWeb (NSView* v) { if ([v isKindOfClass: [WKWebView class]]) return (WKWebView*) v; for (NSView* s in v.subviews) if (auto* w = findWeb (s)) return w; return nil; }
void spin (int ms) { [[NSRunLoop mainRunLoop] runUntilDate: [NSDate dateWithTimeIntervalSinceNow: ms / 1000.0]]; }
// macOS slows a program in the background down until it nearly stands still; not this one
void pageStart() { static id awake = [[NSProcessInfo processInfo] beginActivityWithOptions: NSActivityUserInitiated | NSActivityLatencyCritical reason: @"test"]; (void) awake; }
Page* findPage (juce::Component& w) { return (Page*) findWeb ((NSView*) w.getWindowHandle()); }
juce::String pageJs (Page* page, const juce::String& code)
{
    __block bool ready = false; __block NSString* out = @"";
    [(WKWebView*) page evaluateJavaScript: [NSString stringWithUTF8String: code.toRawUTF8()] completionHandler: ^(id r, NSError* e) { out = [(e ? [NSString stringWithFormat: @"ERROR %@", e.userInfo] : [NSString stringWithFormat: @"%@", r]) copy]; ready = true; }];
    for (int i = 0; i < 300 && ! ready; ++i) spin (10);
    return juce::String::fromUTF8 (out.UTF8String);
}
void pagePicture (Page* page, const juce::File& png)
{
    const auto f = png.getFullPathName(); __block bool done = false;
    [(WKWebView*) page takeSnapshotWithConfiguration: nil completionHandler: ^(NSImage* i, NSError*) { if (i) { auto* rep = [NSBitmapImageRep imageRepWithData: [i TIFFRepresentation]]; [[rep representationUsingType: NSBitmapImageFileTypePNG properties: @{}] writeToFile: [NSString stringWithUTF8String: f.toRawUTF8()] atomically: YES]; } done = true; }];
    for (int i = 0; i < 300 && ! done; ++i) spin (10);
}
