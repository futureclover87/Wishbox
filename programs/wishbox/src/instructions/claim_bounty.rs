use anchor_lang::prelude::*;

use crate::{error::ErrorCode, state::Wish};

#[derive(Accounts)]
pub struct ClaimBounty<'info> {
    #[account(mut)]
    pub initiator: Signer<'info>,

    #[account(mut, has_one = initiator @ ErrorCode::Unauthorized)]
    pub wish_account: Account<'info, Wish>,
}

pub fn handler(ctx: Context<ClaimBounty>) -> Result<()> {
    let wish = &mut ctx.accounts.wish_account;
    let bounty = wish.bounty;
    require!(bounty > 0, ErrorCode::InsufficientBounty);

    // Move only the tracked bounty (not the rent-exempt reserve).
    let wish_ai = wish.to_account_info();
    let initiator_ai = ctx.accounts.initiator.to_account_info();

    **wish_ai.try_borrow_mut_lamports()? = wish_ai
        .lamports()
        .checked_sub(bounty)
        .ok_or_else(|| error!(ErrorCode::InsufficientBounty))?;
    **initiator_ai.try_borrow_mut_lamports()? = initiator_ai
        .lamports()
        .checked_add(bounty)
        .ok_or_else(|| error!(ErrorCode::ArithmeticOverflow))?;

    wish.bounty = 0;
    Ok(())
}

