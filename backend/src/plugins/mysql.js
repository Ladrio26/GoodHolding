import fp from 'fastify-plugin';
import mysql from '@fastify/mysql';

// Connexion MySQL : MYSQL_HOST en env (ex. "mysql" en Docker) ou host.docker.internal
async function mysqlPlugin(fastify) {
  const host = process.env.MYSQL_HOST || 'host.docker.internal';
  await fastify.register(mysql, {
    host,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || 'root',
    database: process.env.MYSQL_DATABASE || 'goodholding',
    promise: true,
  });
}

export default fp(mysqlPlugin);
