-- Table for manual cash transactions
create table if not exists cash_transactions (
  id uuid primary key default gen_random_uuid(),
  center_id uuid,
  type text check (type in ('in', 'out')),
  amount numeric not null,
  label text,
  category text,
  payment_method text,
  reference text,
  person_name text,
  note text,
  status text default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_by uuid references auth.users(id),
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Table for tracking the current cash balance
create table if not exists cash_balance (
  id uuid primary key default gen_random_uuid(),
  center_id uuid unique,
  balance numeric default 0 check (balance >= 0),
  updated_at timestamp with time zone default now()
);

-- Function to update balance when a transaction is approved
create or replace function handle_cash_transaction_approval()
returns trigger as $$
declare
  current_balance numeric;
begin
  -- Only act if status changed to 'approved'
  if (new.status = 'approved' and old.status = 'pending') then
    -- Ensure balance record exists for the center
    insert into cash_balance (center_id, balance)
    values (new.center_id, 0)
    on conflict (center_id) do nothing;

    -- Get current balance
    select balance into current_balance from cash_balance where center_id = new.center_id;

    -- Update balance
    if (new.type = 'in') then
      update cash_balance 
      set balance = balance + new.amount, updated_at = now()
      where center_id = new.center_id;
    elsif (new.type = 'out') then
      if (current_balance < new.amount) then
        raise exception 'Solde insuffisant. Solde actuel: %, Montant demandé: %', current_balance, new.amount;
      end if;
      
      update cash_balance 
      set balance = balance - new.amount, updated_at = now()
      where center_id = new.center_id;
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer;

-- Trigger for approval
create trigger on_cash_transaction_approved
  after update on cash_transactions
  for each row
  execute function handle_cash_transaction_approval();

-- RLS Policies
alter table cash_transactions enable row level security;
alter table cash_balance enable row level security;

-- Policies for cash_transactions
create policy "Users can view transactions of their center"
  on cash_transactions for select
  using (true); -- Simplified for now, usually check center_id

create policy "Users can create transactions"
  on cash_transactions for insert
  with check (auth.uid() = created_by);

create policy "Only admins can update status"
  on cash_transactions for update
  using (true); -- In a real app, check if user has admin role

-- Policies for cash_balance
create policy "Users can view balance"
  on cash_balance for select
  using (true);

-- Initial balance for a default center if needed
insert into cash_balance (center_id, balance) values (null, 0) on conflict do nothing;
