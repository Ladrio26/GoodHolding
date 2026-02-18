# Sauvegardes BDD Good Holding

## Backup manuel (depuis l’hôte, conteneur MySQL nommé `gh_mysql`)

```bash
cd /root/web/src/goodholding.goodloss.fr
mkdir -p backups
docker exec gh_mysql mysqldump -uroot -proot goodholding > backups/goodholding_$(date +%Y%m%d_%H%M%S).sql
```

## Restauration

```bash
cat backups/goodholding_YYYYMMDD_HHMMSS.sql | docker exec -i gh_mysql mysql -uroot -proot goodholding
```

## Dernier backup

Les dumps sont horodatés. Conserver les fichiers pour pouvoir restaurer en cas de perte.
