use anchor_lang::prelude::*;

// 这里保持你的程序 ID 不变
declare_id!("5HQKCnApvXyXFfdw5oGCjMm17WjjBcqHq2jtUdSbnSrC"); 

#[program]
pub mod wishbox {
    use super::*;

    pub fn initialize_wish(ctx: Context<InitializeWish>, description_hash: String, amount: u64) -> Result<()> {
        // 1. 执行转账 (针对 Anchor 0.30 优化)
       
        let cpi_program = ctx.accounts.system_program.key();

        let cpi_accounts = anchor_lang::system_program::Transfer {
            from: ctx.accounts.initiator.to_account_info(),
            to: ctx.accounts.wish.to_account_info(),
        };
        
        // 关键点：第一个参数必须是 .key() 而不是 .to_account_info()
        let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts);
        anchor_lang::system_program::transfer(cpi_ctx, amount)?;

        // 2. 初始化数据
        let wish = &mut ctx.accounts.wish;
        wish.initiator = ctx.accounts.initiator.key();
        wish.bounty = amount;
        wish.description_hash = description_hash;

        Ok(())
    }

    pub fn add_contribution(ctx: Context<AddContribution>, amount: u64) -> Result<()> {
        // 1. 执行转账
        
        let cpi_program = ctx.accounts.system_program.key();

        let cpi_accounts = anchor_lang::system_program::Transfer {
            from: ctx.accounts.contributor.to_account_info(),
            to: ctx.accounts.wish.to_account_info(),
        };
        
        let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts);
        anchor_lang::system_program::transfer(cpi_ctx, amount)?;

        // 2. 更新数据 (先获取 mut 引用)
        let wish = &mut ctx.accounts.wish;
        wish.bounty = wish.bounty.checked_add(amount).ok_or(ErrorCode::ArithmeticOverflow)?;
        
        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeWish<'info> {
    #[account(init, payer = initiator, space = 8 + 32 + 8 + 128)] 
    pub wish: Account<'info, Wish>,
    #[account(mut)]
    pub initiator: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AddContribution<'info> {
    #[account(mut)]
    pub wish: Account<'info, Wish>,
    #[account(mut)]
    pub contributor: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[account]
pub struct Wish {
    pub initiator: Pubkey,
    pub bounty: u64,
    pub description_hash: String,
}

#[error_code]
pub enum ErrorCode {
    #[msg("Numerical overflow")]
    ArithmeticOverflow,
}