#import "FocusBlock.h"

@implementation FocusBlock

RCT_EXPORT_MODULE(FocusBlock);

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (NSArray<NSString *> *)supportedEvents
{
  return @[];
}

RCT_EXPORT_METHOD(startBlocking:(NSArray *)packages options:(NSDictionary *)options)
{
  // iOS does not expose an equivalent third-party app-blocking API.
}

RCT_EXPORT_METHOD(stopBlocking)
{
}

RCT_EXPORT_METHOD(scheduleSessionEnd:(NSDictionary *)options)
{
}

RCT_EXPORT_METHOD(cancelSessionEnd)
{
}

RCT_EXPORT_METHOD(getScheduledSessionEnd:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  resolve(@{ @"sessionId": [NSNull null], @"endsAtMs": @0 });
}

RCT_EXPORT_METHOD(hasBlockedPackages:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  resolve(@(NO));
}

RCT_EXPORT_METHOD(isAccessibilityServiceEnabled:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  resolve(@(NO));
}

RCT_EXPORT_METHOD(getBlockState:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  resolve(@{
    @"active": @(NO),
    @"unlocksUsed": @0,
    @"unlockLimit": @0,
    @"graceRemainingMs": @0
  });
}

RCT_EXPORT_METHOD(openAccessibilitySettings)
{
}

RCT_EXPORT_METHOD(getInstalledApps:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  resolve(@[]);
}

@end
