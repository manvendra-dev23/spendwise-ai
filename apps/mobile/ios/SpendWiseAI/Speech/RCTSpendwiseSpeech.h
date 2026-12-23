#import <Foundation/Foundation.h>
#import <SpendwiseSpeechSpec/SpendwiseSpeechSpec.h>

NS_ASSUME_NONNULL_BEGIN

/// Turbo Module entry point. Conforms to the Codegen-generated protocol (so a
/// mismatch with src/specs/NativeSpendwiseSpeech.ts is a compile error) and
/// forwards to the Swift implementation.
@interface RCTSpendwiseSpeech : NativeSpendwiseSpeechSpecBase <NativeSpendwiseSpeechSpec>
@end

NS_ASSUME_NONNULL_END
