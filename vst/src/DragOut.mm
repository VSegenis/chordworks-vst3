// ChordWorks. Copyright (C) 2026 VSegenis. SPDX-License-Identifier: AGPL-3.0-only
#import <Cocoa/Cocoa.h>
#include "DragOut.h"

// the web view inside the window
static NSView* webViewIn (NSView* v)
{
    if ([v isKindOfClass: NSClassFromString (@"WKWebView")]) return v;
    for (NSView* s in [v subviews]) if (auto* w = webViewIn (s)) return w;
    return nil;
}

@interface CW_DRAG_CLASS : NSObject <NSDraggingSource> { @public std::function<void (bool)> done; NSView* page; }
@end
@implementation CW_DRAG_CLASS
- (NSDragOperation) draggingSession: (NSDraggingSession*) s sourceOperationMaskForDraggingContext: (NSDraggingContext) c { return c == NSDraggingContextOutsideApplication ? NSDragOperationCopy : NSDragOperationCopy | NSDragOperationGeneric; }
- (BOOL) ignoreModifierKeysForDraggingSession: (NSDraggingSession*) s { return YES; }
- (void) draggingSession: (NSDraggingSession*) s endedAtPoint: (NSPoint) p operation: (NSDragOperation) op { 
    // the drag swallowed the mouse button's release: the page would think it is still down, and miss the next press
    if ([page window] != nil)
    {
        auto* w = [page window];
        [page mouseUp: [NSEvent mouseEventWithType: NSEventTypeLeftMouseUp location: [w convertPointFromScreen: p] modifierFlags: 0 timestamp: [[NSProcessInfo processInfo] systemUptime]
                                      windowNumber: [w windowNumber] context: nil eventNumber: 0 clickCount: 1 pressure: 0]];
    }
    auto f = std::move (done); done = nullptr; if (f) f (op != NSDragOperationNone); [self autorelease];
}
- (void) dealloc { [page release]; [super dealloc]; }
@end

bool dragFileOut (juce::Component& from, const juce::File& file, std::function<void (bool)> done)
{
    auto* view = (NSView*) from.getWindowHandle();
    if (view == nil || [view window] == nil || ([NSEvent pressedMouseButtons] & 1) == 0) return false;
    @autoreleasepool
    {
        auto* path = [NSString stringWithUTF8String: file.getFullPathName().toRawUTF8()]; auto* window = [view window];
        const auto at = [window convertPointFromScreen: [NSEvent mouseLocation]]; const auto here = [view convertPoint: at fromView: nil];
        auto* event = [NSEvent mouseEventWithType: NSEventTypeLeftMouseDragged location: at modifierFlags: 0 timestamp: [[NSProcessInfo processInfo] systemUptime]
                                     windowNumber: [window windowNumber] context: nil eventNumber: 0 clickCount: 1 pressure: 1];
        auto* item = [[[NSDraggingItem alloc] initWithPasteboardWriter: [NSURL fileURLWithPath: path]] autorelease];
        [item setDraggingFrame: NSMakeRect (here.x - 16, here.y - 16, 32, 32) contents: [[NSWorkspace sharedWorkspace] iconForFile: path]];
        auto* source = [CW_DRAG_CLASS new]; source->done = std::move (done); source->page = [webViewIn (view) retain];       // lives until the drag ends
        if ([view beginDraggingSessionWithItems: @[ item ] event: event source: source] != nil) return true;
        [source release]; return false;
    }
}
