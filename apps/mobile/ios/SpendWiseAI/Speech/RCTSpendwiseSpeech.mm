#import "RCTSpendwiseSpeech.h"

#import <React/RCTInvalidating.h>
// The generated Swift header also declares the app's SceneDelegate, whose
// superclass comes from here; it must be imported first.
#import <React-RCTAppDelegate/RCTDefaultReactNativeFactoryDelegate.h>

#import "SpendWiseAI-Swift.h"

@interface RCTSpendwiseSpeech () <RCTInvalidating>
@end

@implementation RCTSpendwiseSpeech {
  SpendwiseSpeechRecognizer *_recognizer;
}

+ (NSString *)moduleName
{
  return @"SpendwiseSpeech";
}

- (instancetype)init
{
  if (self = [super init]) {
    _recognizer = [SpendwiseSpeechRecognizer new];
    __weak RCTSpendwiseSpeech *weakSelf = self;
    _recognizer.onResult = ^(NSString *text, BOOL isFinal) {
      [weakSelf emitOnResult:@{@"text" : text, @"isFinal" : @(isFinal)}];
    };
    _recognizer.onError = ^(NSString *code, NSString *message) {
      [weakSelf emitOnError:@{@"code" : code, @"message" : message}];
    };
    _recognizer.onVolume = ^(double level) {
      [weakSelf emitOnVolume:@(level)];
    };
  }
  return self;
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeSpendwiseSpeechSpecJSI>(params);
}

/// JS reloaded or the app is shutting down: release the microphone.
- (void)invalidate
{
  [_recognizer cancel];
}

- (void)isAvailable:(NSString *)locale resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  resolve(@([_recognizer isAvailable:locale]));
}

- (void)getPermissionStatus:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  resolve([_recognizer permissionStatus]);
}

- (void)requestPermission:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_recognizer requestPermission:^(NSString *status) {
    resolve(status);
  }];
}

- (void)start:(NSString *)locale
    contextualStrings:(NSArray *)contextualStrings
       preferOnDevice:(BOOL)preferOnDevice
              resolve:(RCTPromiseResolveBlock)resolve
               reject:(RCTPromiseRejectBlock)reject
{
  [_recognizer startWithLocale:locale
             contextualStrings:contextualStrings
                preferOnDevice:preferOnDevice
                    completion:^(NSString *_Nullable code, NSString *_Nullable message) {
                      if (code != nil) {
                        reject(code, message, nil);
                      } else {
                        resolve(nil);
                      }
                    }];
}

- (void)stop
{
  [_recognizer stop];
}

- (void)cancel
{
  [_recognizer cancel];
}

@end
