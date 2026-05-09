use anchor_lang::prelude::*;

#[error_code]
pub enum ErrorCode {
    #[msg("Description hash exceeds max length")]
    DescriptionHashTooLong,

    #[msg("Contribution amount must be greater than zero")]
    AmountMustBeGreaterThanZero,

    #[msg("Only the wish initiator can claim the bounty")]
    Unauthorized,

    #[msg("Insufficient bounty")]
    InsufficientBounty,

    #[msg("Arithmetic overflow")]
    ArithmeticOverflow,
}
