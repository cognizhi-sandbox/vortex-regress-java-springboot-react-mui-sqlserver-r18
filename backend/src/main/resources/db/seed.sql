-- The rows a fresh throwaway database starts with. {schema} is this process's own schema.
INSERT INTO {schema}.app_user (id, name, email) VALUES
  (1, N'Ada Lovelace', N'ada@example.com'),
  (2, N'Alan Turing', N'alan@example.com');
GO
