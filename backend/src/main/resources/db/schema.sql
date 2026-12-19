    create table app_user (
        id bigint not null,
        name nvarchar(200) not null,
        email nvarchar(320) not null,
        primary key (id)
    );

    alter table app_user 
       add constraint UK1j9d9a06i600gd43uu3km82jw unique (email);
