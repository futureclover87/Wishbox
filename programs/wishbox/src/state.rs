use anchor_lang::prelude::*;

use crate::constants::MAX_DESCRIPTION_HASH_LEN;

#[account]
pub struct Wish {
    /// The person who initialized the wish (and can claim bounty in MVP).
    pub initiator: Pubkey,
    /// Total contributed SOL amount (lamports) tracked by the program.
    pub bounty: u64,
    /// IPFS CID (or equivalent) that describes the requirement.
    pub description_hash: String,
}

impl Wish {
    pub const INIT_SPACE: usize = 8  // discriminator
        + 32                          // initiator
        + 8                           // bounty
        + 4 + MAX_DESCRIPTION_HASH_LEN; // description_hash (String prefix + bytes)
}

